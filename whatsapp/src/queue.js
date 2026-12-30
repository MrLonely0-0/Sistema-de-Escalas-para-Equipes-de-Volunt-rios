/**
 * Consumidor da fila de WhatsApp (`notification_queue`).
 *
 * Garantias:
 *   - reivindicação atômica no banco (claim_notifications usa FOR UPDATE SKIP LOCKED)
 *     → dois workers/restarts nunca enviam a mesma mensagem;
 *   - no máximo MAX_ATTEMPTS tentativas, com volta para a fila em 5 minutos;
 *   - atraso aleatório entre envios (SEND_JITTER_MIN_MS..MAX) para reduzir risco
 *     de bloqueio por spam;
 *   - valida o número no WhatsApp (onWhatsApp) antes de enviar e normaliza o
 *     nono dígito brasileiro.
 */
import { sendText } from './reminders.js';
import { normalizePhone } from './templates.js';

const MAX_ATTEMPTS = Number(process.env.MAX_ATTEMPTS || 3);
const JITTER_MIN_MS = Number(process.env.SEND_JITTER_MIN_MS || 4000);
const JITTER_MAX_MS = Number(process.env.SEND_JITTER_MAX_MS || 9000);
const RETRY_DELAY_MS = Number(process.env.RETRY_DELAY_MS || 5 * 60 * 1000);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const jitter = () =>
  JITTER_MIN_MS + Math.floor(Math.random() * Math.max(1, JITTER_MAX_MS - JITTER_MIN_MS));

/** variante do número que o WhatsApp aceita (com e sem o 9º dígito) */
export const phoneCandidates = (raw) => {
  const base = normalizePhone(raw);
  if (!base) return [];
  const list = [base];
  // 55 + DDD(2) + 9 + 8 dígitos  →  também tenta sem o nono dígito
  if (base.length === 13 && base.startsWith('55') && base[4] === '9') {
    list.push(`${base.slice(0, 4)}${base.slice(5)}`);
  }
  // 55 + DDD + 8 dígitos → tenta com o nono dígito
  if (base.length === 12 && base.startsWith('55')) {
    list.push(`${base.slice(0, 4)}9${base.slice(4)}`);
  }
  return list;
};

/**
 * Confere no WhatsApp qual variante do número existe; devolve '' se nenhuma.
 * Brasil: o nono dígito é a causa nº 1 de mensagem que "sai" e não chega.
 */
export const resolveJid = async ({ sock, phone, logger }) => {
  for (const candidate of phoneCandidates(phone)) {
    try {
      const result = await sock.onWhatsApp(`${candidate}@s.whatsapp.net`);
      if (Array.isArray(result) && result.length > 0) return candidate;
    } catch (err) {
      logger?.debug?.({ err, candidate }, 'onWhatsApp falhou');
    }
  }
  return '';
};

export const drainQueue = async ({ sb, sock, logger, limit = 5 }) => {
  const { data: claimed, error } = await sb.rpc('claim_notifications', { p_limit: limit });
  if (error) {
    logger?.warn({ err: error }, 'não foi possível reivindicar a fila');
    return { sent: 0, failed: 0, retried: 0, error: error.message };
  }

  const items = claimed ?? [];
  if (!items.length) return { sent: 0, failed: 0, retried: 0 };

  let sent = 0;
  let failed = 0;
  let retried = 0;
  const problems = [];

  for (const item of items) {
    const phone = normalizePhone(item.recipient_phone);
    let ok = false;
    let reason = '';

    if (!phone) {
      reason = 'telefone vazio';
    } else {
      const jid = await resolveJid({ sock, phone, logger });
      if (!jid) {
        reason = 'número não tem WhatsApp';
      } else {
        const res = await sendText({
          sb,
          sock,
          churchId: item.church_id,
          phone: jid,
          text: item.message_body,
          volunteerId: item.volunteer_id,
          logger,
          eventTitle: { scale: 'Escala', reminder: 'Lembrete', cancel: 'Cancelamento' }[item.kind] ?? 'WhatsApp',
        });
        ok = res.ok;
        reason = res.error ?? '';
      }
    }

    if (ok) {
      sent++;
      await sb
        .from('notification_queue')
        .update({ status: 'sent', sent_at: new Date().toISOString(), error_message: null, updated_at: new Date().toISOString() })
        .eq('id', item.id);
    } else {
      const attempts = Number(item.attempts ?? 1);
      const final = attempts >= MAX_ATTEMPTS;
      if (final) failed++;
      else retried++;

      await sb
        .from('notification_queue')
        .update({
          status: final ? 'failed' : 'pending',
          error_message: reason.slice(0, 500),
          scheduled_at: final ? item.scheduled_at : new Date(Date.now() + RETRY_DELAY_MS).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', item.id);

      problems.push(`${item.recipient_name || item.recipient_phone}: ${reason}`);
    }

    if (items.indexOf(item) < items.length - 1) await sleep(jitter());
  }

  if (sent || failed || retried) logger?.info({ sent, failed, retried }, 'fila de WhatsApp processada');
  return { sent, failed, retried, problems: problems.slice(0, 5) };
};

/** números para o cartão de status no app */
export const queueStats = async ({ sb, churchId }) => {
  const counts = { pending: 0, processing: 0, sent: 0, failed: 0, cancelled: 0 };
  const { data, error } = await sb
    .from('notification_queue')
    .select('status')
    .eq('church_id', churchId)
    .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());
  if (error) return { ...counts, error: error.message };
  for (const row of data ?? []) {
    if (counts[row.status] !== undefined) counts[row.status]++;
  }
  return counts;
};
