/**
 * Agendador dos avisos de escala.
 *
 * Regras (configuráveis em Configurações → Integrações):
 *   - aviso de "escala publicada" no momento em que o culto entra na escala
 *   - um dia antes do culto (autoRemind)
 *   - no dia do culto (remindOnEventDay)
 *   - a partir do horário remindTime (fuso da igreja)
 *   - aviso de cancelamento quando um culto é cancelado no app
 *
 * O agendador NÃO envia nada: ele grava em `notification_queue`. Quem envia é o
 * worker (src/queue.js), com delay aleatório, tentativas e controle de duplicidade.
 * A deduplicação vive no banco (índice único em `dedupe_key`), então reiniciar o
 * serviço não repete mensagem.
 */
import { randomUUID } from 'node:crypto';

import {
  buildCancelText,
  buildReminderText,
  buildScaleText,
  normalizePhone,
  prettyDate,
} from './templates.js';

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

const newToken = () => randomUUID().replace(/-/g, '');

/**
 * Lê o estado da igreja, monta as mensagens pendentes e enfileira.
 * @returns {Promise<{queued:number, skipped:number, reason?:string, at?:object}>}
 */
export const scheduleFromState = async ({ sb, churchId, meta, logger, appUrl, force = false }) => {
  const { data: row, error } = await sb
    .from('church_state')
    .select('data')
    .eq('church_id', churchId)
    .maybeSingle();
  if (error || !row?.data) return { queued: 0, skipped: 0, reason: 'sem estado da igreja' };

  const data = row.data;
  const settings = data.settings ?? {};
  if (!settings.autoRemind && !force) return { queued: 0, skipped: 0, reason: 'lembretes desligados' };

  const timeZone = settings.timezone || 'America/Recife';
  const now = localNow(timeZone);
  const remindTime = settings.remindTime || '09:00';
  if (!force && now.time < remindTime) {
    return { queued: 0, skipped: 0, reason: `aguardando o horário (${remindTime})` };
  }

  const tomorrow = addDays(now.date, 1);
  const volunteers = new Map((data.volunteers ?? []).map((v) => [v.id, v]));
  const roles = new Map((data.roles ?? []).map((r) => [r.id, r]));
  const signature = settings.whatsappSignature;
  const responsavel = settings.responsavelEscalas || settings.name || '';

  const rows = [];
  let skipped = 0;

  const push = (volunteer, event, roleName, kind, dedupeKey, build) => {
    const phone = normalizePhone(volunteer?.phone ?? '');
    if (!phone) {
      skipped++;
      return;
    }
    const token = newToken();
    rows.push({
      church_id: churchId,
      volunteer_id: volunteer?.id ?? null,
      event_id: event.id,
      slot_id: null, // preenchido abaixo quando houver vaga
      kind,
      recipient_name: volunteer?.name ?? '',
      recipient_phone: phone,
      message_body: build(token),
      action_token: token,
      dedupe_key: dedupeKey,
      scheduled_at: new Date().toISOString(),
      status: 'pending',
    });
  };

  for (const event of data.events ?? []) {
    const previousStatus = meta.events?.[event.id];
    const wasKnown = previousStatus !== undefined;

    /* ---- aviso de cancelamento ---- */
    if (event.status === 'cancelled' && wasKnown && previousStatus !== 'cancelled') {
      for (const slot of event.slots ?? []) {
        if (!slot.volunteerId) continue;
        const volunteer = volunteers.get(slot.volunteerId);
        push(volunteer, event, roles.get(slot.roleId)?.name, 'cancel', `cancel:${event.id}:${slot.volunteerId}`, () =>
          buildCancelText({ event, roleName: roles.get(slot.roleId)?.name, signature }),
        );
        const last = rows[rows.length - 1];
        if (last) last.slot_id = slot.id;
      }
    }

    /* ---- escala publicada (primeira vez que vemos como publicada) ---- */
    if (event.status === 'published' && previousStatus !== 'published') {
      for (const slot of event.slots ?? []) {
        if (!slot.volunteerId) continue;
        const volunteer = volunteers.get(slot.volunteerId);
        push(volunteer, event, roles.get(slot.roleId)?.name, 'scale', `scale:${event.id}:${slot.volunteerId}`, (token) =>
          buildScaleText({
            name: volunteer?.name,
            event,
            roleName: roles.get(slot.roleId)?.name,
            responsavel,
            signature,
            appUrl,
            token,
          }),
        );
        const last = rows[rows.length - 1];
        if (last) last.slot_id = slot.id;
      }
    }

    meta.events = { ...(meta.events ?? {}), [event.id]: event.status };

    if (event.status !== 'published') continue;

    /* ---- D-1 e no dia ---- */
    const kind = event.date === tomorrow ? 'd1' : event.date === now.date && settings.remindOnEventDay ? 'd0' : null;
    if (!kind) continue;

    for (const slot of event.slots ?? []) {
      if (!slot.volunteerId) continue;
      const volunteer = volunteers.get(slot.volunteerId);
      push(volunteer, event, roles.get(slot.roleId)?.name, 'reminder', `reminder:${kind}:${event.id}:${slot.volunteerId}`, (token) =>
        buildReminderText({
          name: volunteer?.name,
          event,
          roleName: roles.get(slot.roleId)?.name,
          kind,
          signature,
          appUrl,
          token,
        }),
      );
      const last = rows[rows.length - 1];
      if (last) last.slot_id = slot.id;
    }
  }

  if (!rows.length) return { queued: 0, skipped, at: now };

  /* já enfileirado antes? (índice único protege, mas evitamos ruído no log) */
  const keys = rows.map((r) => r.dedupe_key);
  const { data: existing } = await sb
    .from('notification_queue')
    .select('dedupe_key')
    .eq('church_id', churchId)
    .in('dedupe_key', keys);
  const done = new Set((existing ?? []).map((r) => r.dedupe_key));
  const fresh = rows.filter((r) => !done.has(r.dedupe_key));
  if (!fresh.length) return { queued: 0, skipped: skipped + rows.length, at: now };

  const { error: insertError } = await sb.from('notification_queue').insert(fresh);
  if (insertError) {
    logger?.warn({ err: insertError }, 'falha ao enfileirar mensagens');
    return { queued: 0, skipped, reason: insertError.message, at: now };
  }

  logger?.info({ queued: fresh.length, skipped }, 'mensagens enfileiradas');
  return { queued: fresh.length, skipped, at: now };
};

/** envia texto e grava em message_log (usado pela fila e pelo teste manual) */
export const sendText = async ({ sb, sock, churchId, phone, text, volunteerId = null, logger, eventTitle }) => {
  const to = normalizePhone(phone);
  if (!to) return { ok: false, error: 'sem telefone' };
  const jid = `${to}@s.whatsapp.net`;
  try {
    const sent = await sock.sendMessage(jid, { text });
    await sb.from('message_log').insert({
      church_id: churchId,
      volunteer_id: volunteerId,
      phone: to,
      body: eventTitle ? `${eventTitle} — ${text.slice(0, 400)}` : text,
      channel: 'wa_web',
      status: 'sent',
    });
    return { ok: true, id: sent?.key?.id ?? null };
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

export { prettyDate };
