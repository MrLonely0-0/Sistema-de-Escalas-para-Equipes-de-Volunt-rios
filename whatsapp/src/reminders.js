/**
 * Lembretes automáticos de escala pelo WhatsApp Web.
 *
 * Regras (configuráveis em Configurações → Integrações):
 *   - um dia antes do culto (sempre que autoRemind estiver ligado)
 *   - no dia do culto, se remindOnEventDay estiver ligado
 *   - a partir do horário remindTime (fuso da igreja)
 *   - aviso de cancelamento quando um culto é cancelado no app
 *
 * Cada envio fica em message_log e é deduplicado em whatsapp_session(id='meta'),
 * então reiniciar o serviço não manda mensagem repetida.
 */

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** data/hora locais no fuso da igreja (independente do fuso do servidor) */
const localNow = (timeZone) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '00';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
};

const addDays = (isoDate, days) => {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
};

const prettyDate = (isoDate) => {
  const [y, m, d] = isoDate.split('-');
  const weekday = WEEKDAYS[new Date(`${isoDate}T12:00:00Z`).getUTCDay()];
  return `${weekday}, ${d}/${m}`;
};

const normalizePhone = (raw) => {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55')) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
};

const firstName = (name) => {
  const clean = String(name ?? '').trim();
  if (!clean) return '';
  const first = clean.split(/\s+/)[0];
  return /^(pr|pra|sr|sra|dr|dra)\.?$/i.test(first) ? clean.split(/\s+/).slice(0, 2).join(' ') : first;
};

const signatureLine = (signature) => (signature ? `\n\n_${signature}_` : '');

export const buildReminderText = ({ name, event, roleName, kind, signature }) => {
  const when = kind === 'd1' ? 'Amanhã' : 'Hoje';
  const closing =
    kind === 'd1'
      ? 'Chegue 40 minutos antes e, se não puder servir, avise a liderança hoje mesmo.'
      : 'Nos vemos daqui a pouco! Se algo mudou, avise a liderança.';
  return [
    `Olá, ${firstName(name) || 'amigo(a)'}! 🙏`,
    '',
    `${when} você serve em *${event.title}*.`,
    `📅 ${prettyDate(event.date)} às ${String(event.startTime).slice(0, 5)}`,
    roleName ? `🎯 Função: ${roleName}` : null,
    event.location ? `📍 ${event.location}` : null,
    '',
    closing,
  ]
    .filter((line) => line !== null)
    .join('\n')
    .concat(signatureLine(signature));
};

export const buildCancelText = ({ event, roleName, signature }) =>
  [
    'Atenção, equipe! ⚠️',
    '',
    `O culto *${event.title}* de ${prettyDate(event.date)} às ${String(event.startTime).slice(0, 5)} foi *cancelado*.`,
    roleName ? `Sua função era: ${roleName}.` : null,
    '',
    'Obrigado por servir — a liderança avisa quando houver nova data.',
  ]
    .filter((line) => line !== null)
    .join('\n')
    .concat(signatureLine(signature));

/** envia texto e grava em message_log */
export const sendText = async ({ sb, sock, churchId, phone, text, volunteerId = null, logger, eventTitle }) => {
  const to = normalizePhone(phone);
  if (!to) return { ok: false, error: 'sem telefone' };
  const jid = `${to}@s.whatsapp.net`;
  try {
    await sock.sendMessage(jid, { text });
    await sb.from('message_log').insert({
      church_id: churchId,
      volunteer_id: volunteerId,
      phone: to,
      body: eventTitle ? `${eventTitle} — ${text.slice(0, 400)}` : text,
      channel: 'wa_web',
      status: 'sent',
    });
    return { ok: true };
  } catch (err) {
    logger?.warn({ err }, 'falha ao enviar mensagem');
    await sb.from('message_log').insert({
      church_id: churchId,
      volunteer_id: volunteerId,
      phone: to,
      body: eventTitle ? `${eventTitle} — ${text.slice(0, 400)}` : text,
      channel: 'wa_web',
      status: 'failed',
      error: String(err?.message ?? err),
    });
    return { ok: false, error: String(err?.message ?? err) };
  }
};

export const runReminders = async ({ sb, sock, churchId, meta, logger, force = false }) => {
  const { data: row, error } = await sb
    .from('church_state')
    .select('data')
    .eq('church_id', churchId)
    .maybeSingle();
  if (error || !row?.data) return { sent: 0, skipped: 0, reason: 'sem estado da igreja' };

  const data = row.data;
  const settings = data.settings ?? {};
  if (!settings.autoRemind && !force) return { sent: 0, skipped: 0, reason: 'lembretes desligados' };

  const timeZone = settings.timezone || 'America/Recife';
  const now = localNow(timeZone);
  const remindTime = settings.remindTime || '09:00';
  if (!force && now.time < remindTime) {
    return { sent: 0, skipped: 0, reason: `aguardando o horário (${remindTime})` };
  }

  const tomorrow = addDays(now.date, 1);
  const volunteers = new Map((data.volunteers ?? []).map((v) => [v.id, v]));
  const roles = new Map((data.roles ?? []).map((r) => [r.id, r]));

  let sent = 0;
  let skipped = 0;
  const problems = [];

  for (const event of data.events ?? []) {
    const previousStatus = meta.events?.[event.id];

    // aviso de cancelamento
    if (event.status === 'cancelled' && previousStatus && previousStatus !== 'cancelled') {
      for (const slot of event.slots ?? []) {
        if (!slot.volunteerId) continue;
        const key = `cancel:${event.id}:${slot.volunteerId}`;
        if (meta.sent?.[key]) {
          skipped++;
          continue;
        }
        const volunteer = volunteers.get(slot.volunteerId);
        const phone = normalizePhone(volunteer?.phone ?? '');
        if (!phone) {
          skipped++;
          continue;
        }
        const text = buildCancelText({
          event,
          roleName: roles.get(slot.roleId)?.name,
          signature: settings.whatsappSignature,
        });
        const res = await sendText({
          sb,
          sock,
          churchId,
          phone,
          text,
          volunteerId: slot.volunteerId,
          logger,
          eventTitle: `Cancelamento · ${event.title}`,
        });
        if (res.ok) {
          sent++;
          meta.sent = { ...(meta.sent ?? {}), [key]: new Date().toISOString() };
        } else {
          problems.push(`${volunteer?.name ?? slot.volunteerId}: ${res.error}`);
        }
      }
    }

    meta.events = { ...(meta.events ?? {}), [event.id]: event.status };

    if (event.status !== 'published') continue;

    const kind =
      event.date === tomorrow ? 'd1' : event.date === now.date && settings.remindOnEventDay ? 'd0' : null;
    if (!kind) continue;

    for (const slot of event.slots ?? []) {
      if (!slot.volunteerId) continue;
      const key = `${kind}:${event.id}:${slot.volunteerId}`;
      if (meta.sent?.[key]) {
        skipped++;
        continue;
      }
      const volunteer = volunteers.get(slot.volunteerId);
      const phone = normalizePhone(volunteer?.phone ?? '');
      if (!phone) {
        skipped++;
        continue;
      }
      const text = buildReminderText({
        name: volunteer.name,
        event,
        roleName: roles.get(slot.roleId)?.name,
        kind,
        signature: settings.whatsappSignature,
      });
      const res = await sendText({
        sb,
        sock,
        churchId,
        phone,
        text,
        volunteerId: slot.volunteerId,
        logger,
        eventTitle: `Lembrete ${kind === 'd1' ? '24h' : 'no dia'} · ${event.title}`,
      });
      if (res.ok) {
        sent++;
        meta.sent = { ...(meta.sent ?? {}), [key]: new Date().toISOString() };
      } else {
        problems.push(`${volunteer?.name ?? slot.volunteerId}: ${res.error}`);
      }
    }
  }

  return { sent, skipped, problems, at: now };
};
