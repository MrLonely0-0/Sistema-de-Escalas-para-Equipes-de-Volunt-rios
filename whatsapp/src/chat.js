/**
 * Conversas do WhatsApp dentro do app.
 *
 * O worker guarda em `chat_messages` tudo o que entra e o que sai do número
 * conectado. A aba WhatsApp (ADM) lê a lista de conversas e o histórico pelo
 * próprio serviço — assim a liderança vê as respostas sem pegar o celular.
 *
 * Limite honesto: o WhatsApp Web (multi-device) não entrega o histórico
 * anterior ao pareamento. A conversa começa a ser registrada a partir da
 * conexão.
 */
import { normalizePhone } from './templates.js';

/** 5581999999999@s.whatsapp.net → 5581999999999 */
export const phoneFromJid = (jid) => String(jid ?? '').split('@')[0].split(':')[0];

/** grupos, listas de transmissão e status não entram nas conversas */
export const isDirectChat = (jid) =>
  typeof jid === 'string' && jid.endsWith('@s.whatsapp.net') && !jid.startsWith('status@');

/** texto legível de qualquer tipo de mensagem (texto, imagem com legenda, áudio…) */
export const extractText = (message) => {
  const m = message?.message;
  if (!m) return '';
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.documentMessage?.caption ||
    m.buttonsResponseMessage?.selectedDisplayText ||
    m.listResponseMessage?.title ||
    (m.audioMessage ? '🎤 Mensagem de voz' : '') ||
    (m.imageMessage ? '📷 Foto' : '') ||
    (m.videoMessage ? '🎬 Vídeo' : '') ||
    (m.documentMessage ? '📄 Documento' : '') ||
    (m.stickerMessage ? '🏷️ Figurinha' : '') ||
    (m.reactionMessage ? '' : '') ||
    ''
  );
};

/** nome do contato: pushName (quem mandou) ou o nome salvo no WhatsApp */
export const contactName = (message) =>
  message?.pushName || message?.verifiedBizName || message?.key?.remoteJid?.split('@')[0] || '';

/**
 * Grava uma mensagem (entrada ou saída). Silencioso: falhar aqui nunca deve
 * derrubar a conexão do WhatsApp.
 */
export const storeMessage = async ({ sb, churchId, logger, message, direction, volunteerId = null }) => {
  try {
    const jid = message?.key?.remoteJid;
    if (!churchId || !isDirectChat(jid)) return null;

    const body = extractText(message);
    if (!body) return null; // reações, protocolo, recibo de leitura…

    const phone = normalizePhone(phoneFromJid(jid));
    const row = {
      church_id: churchId,
      volunteer_id: volunteerId,
      jid,
      phone,
      direction,
      body,
      push_name: direction === 'in' ? String(contactName(message) ?? '') || null : null,
      wa_id: message?.key?.id ?? null,
      created_at: new Date((message?.messageTimestamp ? Number(message.messageTimestamp) : Date.now() / 1000) * 1000).toISOString(),
    };

    const { error } = await sb.from('chat_messages').insert(row);
    if (error) {
      // wa_id único: mensagem repetida (reconexão) não duplica no histórico
      if (!String(error.message || '').includes('duplicate')) {
        logger?.debug?.({ err: error }, 'não foi possível salvar a mensagem da conversa');
      }
      return null;
    }
    return row;
  } catch (err) {
    logger?.debug?.({ err }, 'falha ao guardar a conversa');
    return null;
  }
};

/** Últimas conversas: agrupa por jid e devolve a última mensagem de cada uma. */
export const listChats = async ({ sb, churchId, limit = 400 }) => {
  const { data, error } = await sb
    .from('chat_messages')
    .select('jid, phone, body, direction, push_name, created_at')
    .eq('church_id', churchId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;

  const byJid = new Map();
  for (const row of data ?? []) {
    const current = byJid.get(row.jid);
    if (!current) {
      byJid.set(row.jid, {
        jid: row.jid,
        phone: row.phone,
        name: row.push_name || '',
        lastBody: row.body,
        lastDirection: row.direction,
        lastAt: row.created_at,
        count: 1,
      });
    } else {
      current.count += 1;
      if (!current.name && row.push_name) current.name = row.push_name;
    }
  }
  return [...byJid.values()].slice(0, 50);
};

/** Histórico de uma conversa (ordem cronológica). */
export const listMessages = async ({ sb, churchId, jid, limit = 150 }) => {
  const { data, error } = await sb
    .from('chat_messages')
    .select('id, jid, phone, body, direction, push_name, created_at')
    .eq('church_id', churchId)
    .eq('jid', jid)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).reverse();
};
