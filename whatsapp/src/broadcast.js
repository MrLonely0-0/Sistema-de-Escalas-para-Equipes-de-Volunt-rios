/**
 * Mensagens em massa (boas-vindas, pedido de disponibilidade, comunicados).
 *
 * O app (aba WhatsApp) manda o texto com marcadores e a lista de pessoas; aqui
 * cada mensagem vira uma linha em `notification_queue`. Quem envia é o
 * consumidor da fila (src/queue.js), com atraso aleatório de 4–9 s, até 3
 * tentativas e validação do número — o mesmo caminho dos lembretes de escala.
 * Assim um envio para 40 pessoas não vira 40 mensagens de uma vez (risco de
 * bloqueio do número).
 *
 * Marcadores aceitos no texto:
 *   {nome}           → primeiro nome de quem recebe ("amigo(a)" se vier vazio)
 *   {nome_completo}  → nome inteiro
 *   {igreja}         → nome da igreja
 *   {link}           → URL do app
 *
 * Nada aqui fala com a rede nestas funções puras (testáveis): o insert fica em
 * `insertBroadcast`, que recebe o client do Supabase.
 */
import { firstName, normalizePhone } from './templates.js';

/** limite defensivo: o app nunca manda mais que isso por vez */
export const MAX_RECIPIENTS = 500;
export const MAX_TEXT = 4000;
/** o PostgREST aceita listas grandes, mas em blocos é mais seguro e previsível */
const INSERT_CHUNK = 100;

const chunks = (list, size) => {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

/** Troca os marcadores pelos dados de quem recebe. */
export const renderTemplate = (text, { name = '', churchName = '', appUrl = '' } = {}) =>
  String(text ?? '')
    .replace(/\{nome_completo\}/gi, String(name ?? '').trim())
    .replace(/\{nome\}/gi, firstName(name) || 'amigo(a)')
    .replace(/\{igreja\}/gi, String(churchName ?? '').trim() || 'nossa igreja')
    .replace(/\{link\}/gi, String(appUrl ?? '').replace(/\/+$/, ''));

/** Prefixo de deduplicação vindo do app (só letras, números, `-`, `_`, `:`). */
export const sanitizePrefix = (prefix) => {
  const clean = String(prefix ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9:_-]/g, '')
    .slice(0, 80);
  return clean || '';
};

/**
 * Valida e monta as linhas da fila.
 * @returns {{rows: object[], invalid: {phone: string, name: string, reason: string}[]}}
 */
export const prepareRecipients = ({ recipients, text, churchName = '', appUrl = '', dedupePrefix = '' }) => {
  const rows = [];
  const invalid = [];
  const seen = new Set();

  for (const raw of Array.isArray(recipients) ? recipients : []) {
    const name = String(raw?.name ?? '').trim();
    const phone = normalizePhone(raw?.phone);
    // 55 + DDD(2) + número → 12 (fixo) ou 13 (celular) dígitos
    if (!phone || phone.length < 12 || phone.length > 13) {
      invalid.push({ phone: String(raw?.phone ?? ''), name, reason: 'telefone inválido' });
      continue;
    }
    if (seen.has(phone)) continue; // mesma pessoa duas vezes na lista
    seen.add(phone);

    const volunteerId = raw?.volunteerId ? String(raw.volunteerId) : null;
    // cada pessoa pode ter um texto próprio (ex.: mensagem com o culto dela);
    // sem texto próprio, usa o texto comum do envio
    const body = renderTemplate(raw?.text ? raw.text : text, { name, churchName, appUrl }).trim();
    if (!body) {
      invalid.push({ phone, name, reason: 'mensagem vazia' });
      continue;
    }
    rows.push({
      volunteer_id: volunteerId,
      recipient_name: name || null,
      recipient_phone: phone,
      message_body: body,
      dedupe_key: dedupePrefix ? `${dedupePrefix}:${volunteerId || phone}` : null,
    });
  }

  return { rows, invalid };
};

/**
 * Grava as mensagens na fila. Com `dedupePrefix`, quem já recebeu esse prefixo
 * (ex.: boas-vindas de hoje) não recebe de novo — evita disparo duplicado.
 */
export const insertBroadcast = async ({ sb, churchId, rows, logger }) => {
  if (!rows.length) return { queued: 0, skipped: 0 };

  let pending = rows;
  let skipped = 0;

  const prefixed = rows.filter((r) => r.dedupe_key);
  if (prefixed.length) {
    const prefix = prefixed[0].dedupe_key.split(':').slice(0, -1).join(':');
    const { data: existing, error } = await sb
      .from('notification_queue')
      .select('dedupe_key')
      .eq('church_id', churchId)
      .like('dedupe_key', `${prefix}:%`);
    if (error) throw error;
    const used = new Set((existing ?? []).map((r) => r.dedupe_key));
    pending = rows.filter((r) => !r.dedupe_key || !used.has(r.dedupe_key));
    skipped = rows.length - pending.length;
  }

  const now = new Date().toISOString();
  let queued = 0;
  for (const part of chunks(pending, INSERT_CHUNK)) {
    const { data, error } = await sb
      .from('notification_queue')
      .insert(
        part.map((row) => ({
          church_id: churchId,
          volunteer_id: row.volunteer_id,
          kind: 'manual',
          recipient_name: row.recipient_name,
          recipient_phone: row.recipient_phone,
          message_body: row.message_body,
          dedupe_key: row.dedupe_key,
          scheduled_at: now,
          status: 'pending',
        })),
      )
      .select('id');
    if (error) throw error;
    queued += (data ?? []).length;
  }

  logger?.info?.({ queued, skipped }, 'mensagens em massa enfileiradas');
  return { queued, skipped };
};
