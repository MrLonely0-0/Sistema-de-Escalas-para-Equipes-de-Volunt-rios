/**
 * Espelho das conversas do WhatsApp dentro do app.
 *
 * O worker guarda duas coisas no Supabase:
 *   - `chat_threads`  → a lista de conversas (nome, grupo, não lidas, última msg)
 *   - `chat_messages` → as mensagens de cada conversa
 *
 * A aba WhatsApp → Conversas lê as duas e mostra a lista + o histórico, no
 * formato do WhatsApp Web.
 *
 * O que dá e o que não dá:
 *   - o WhatsApp Web (multi-device) só entrega o histórico **no pareamento**.
 *     Ligamos `syncFullHistory`, então ao ler o QR o celular manda conversas e
 *     contatos; a partir daí tudo o que entra/sai é gravado em tempo real.
 *   - grupos entram na lista (leitura). Envio para grupo não é feito pelo app.
 *   - mensagens sem texto (reação, recibo, "digitando") são ignoradas; mídia
 *     entra como marcador.
 */
import { normalizePhone } from './templates.js';

const STATUS_JID = 'status@broadcast';

/** 5581999999999@s.whatsapp.net → 5581999999999 */
export const phoneFromJid = (jid) => String(jid ?? '').split('@')[0].split(':')[0];

/** conversa individual */
export const isDirectChat = (jid) =>
  typeof jid === 'string' && jid.endsWith('@s.whatsapp.net') && !jid.startsWith(STATUS_JID);

/** conversa que o espelho mostra: individual ou grupo */
export const isSupportedChat = (jid) =>
  typeof jid === 'string' &&
  !jid.startsWith(STATUS_JID) &&
  (jid.endsWith('@s.whatsapp.net') || jid.endsWith('@g.us'));

export const isGroupJid = (jid) => typeof jid === 'string' && jid.endsWith('@g.us');

/** texto legível de qualquer tipo de mensagem (texto, legenda, áudio…) */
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
    (m.contactMessage ? '👤 Contato' : '') ||
    (m.locationMessage ? '📍 Localização' : '') ||
    ''
  );
};

/** nome do contato: pushName (quem mandou) ou o próprio número */
export const contactName = (message) =>
  message?.pushName || message?.verifiedBizName || phoneFromJid(message?.key?.remoteJid) || '';

/** timestamp da mensagem em ISO (usa messageTimestamp quando existe) */
const isoFrom = (message) => {
  const raw = message?.messageTimestamp;
  const seconds = raw ? Number(raw) : Date.now() / 1000;
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : Date.now() / 1000;
  return new Date(safe * 1000).toISOString();
};

/** nome do autor em grupos (`participant` vem como jid) */
const authorOf = (message) => {
  const participant = message?.key?.participant || message?.participant;
  return participant ? phoneFromJid(participant) : null;
};

/**
 * Grava a conversa: atualiza `chat_threads` e insere em `chat_messages`.
 * Silencioso — falhar aqui nunca deve derrubar a conexão do WhatsApp.
 */
export const storeMessage = async ({
  sb,
  churchId,
  logger,
  message,
  direction,
  volunteerId = null,
  chatName = null,
  countUnread = true,
}) => {
  try {
    const jid = message?.key?.remoteJid;
    if (!churchId || !isSupportedChat(jid)) return null;

    const body = extractText(message);
    if (!body) return null;

    const group = isGroupJid(jid);
    const phone = group ? '' : normalizePhone(phoneFromJid(jid));
    const at = isoFrom(message);
    const waId = message?.key?.id ?? null;

    // 1) mensagem (o índice único em wa_id evita duplicata em reconexão)
    const row = {
      church_id: churchId,
      volunteer_id: group ? null : volunteerId,
      jid,
      phone,
      direction,
      body,
      is_group: group,
      author: group ? authorOf(message) : null,
      push_name: direction === 'in' && !group ? String(contactName(message) ?? '') || null : null,
      wa_id: waId,
      created_at: at,
    };

    const { error } = await sb.from('chat_messages').insert(row);
    if (error && !String(error.message || '').includes('duplicate')) {
      logger?.debug?.({ err: error }, 'não foi possível salvar a mensagem da conversa');
      return null;
    }

    // 2) lista de conversas
    const { data: current } = await sb
      .from('chat_threads')
      .select('unread, name, last_at')
      .eq('church_id', churchId)
      .eq('jid', jid)
      .maybeSingle();

    const isNewer = !current?.last_at || new Date(at) >= new Date(current.last_at);
    const unread = (current?.unread ?? 0) + (direction === 'in' && countUnread ? 1 : 0);
    const name =
      chatName ||
      current?.name ||
      (group ? null : row.push_name) ||
      null;

    await sb.from('chat_threads').upsert(
      {
        church_id: churchId,
        jid,
        phone,
        name,
        is_group: group,
        unread,
        last_body: isNewer ? body : undefined,
        last_direction: isNewer ? direction : undefined,
        last_at: isNewer ? at : undefined,
      },
      { onConflict: 'church_id,jid' },
    );

    return row;
  } catch (err) {
    logger?.debug?.({ err }, 'falha ao guardar a conversa');
    return null;
  }
};

/**
 * Histórico que o celular manda no pareamento (`messaging-history.set`).
 * Guarda contatos/nomes e as mensagens — é o que enche o espelho de início.
 */
export const syncHistory = async ({ sb, churchId, logger, chats = [], contacts = [], messages = [] }) => {
  let saved = 0;
  try {
    for (const chat of chats ?? []) {
      const jid = chat?.id;
      if (!isSupportedChat(jid)) continue;
      const group = isGroupJid(jid);
      const { data: current } = await sb
        .from('chat_threads')
        .select('unread, last_at')
        .eq('church_id', churchId)
        .eq('jid', jid)
        .maybeSingle();
      const lastAt = chat?.conversationTimestamp
        ? new Date(Number(chat.conversationTimestamp) * 1000).toISOString()
        : current?.last_at ?? new Date().toISOString();
      await sb.from('chat_threads').upsert(
        {
          church_id: churchId,
          jid,
          phone: group ? '' : normalizePhone(phoneFromJid(jid)),
          name: chat?.name || chat?.subject || null,
          is_group: group,
          unread: Math.max(current?.unread ?? 0, Number(chat?.unreadCount ?? 0) || 0),
          last_at: lastAt,
        },
        { onConflict: 'church_id,jid' },
      );
    }

    for (const contact of contacts ?? []) {
      const jid = contact?.id;
      if (!isSupportedChat(jid) || isGroupJid(jid)) continue;
      const name = contact?.name || contact?.notify || contact?.verifiedName;
      if (!name) continue;
      await sb
        .from('chat_threads')
        .update({ name })
        .eq('church_id', churchId)
        .eq('jid', jid)
        .is('name', null);
    }

    // mensagens do histórico (as mais novas primeiro; o banco deduplica por wa_id)
    const ordered = [...(messages ?? [])].sort(
      (a, b) => Number(b?.messageTimestamp ?? 0) - Number(a?.messageTimestamp ?? 0),
    );
    for (const message of ordered.slice(0, 800)) {
      const jid = message?.key?.remoteJid;
      if (!isSupportedChat(jid)) continue;
      const chat = (chats ?? []).find((c) => c?.id === jid);
      const stored = await storeMessage({
        sb,
        churchId,
        logger,
        message,
        direction: message?.key?.fromMe ? 'out' : 'in',
        chatName: chat?.name || chat?.subject || null,
        countUnread: false, // histórico antigo não vira "não lida"
      });
      if (stored) saved += 1;
    }

    logger?.info?.({ chats: chats?.length ?? 0, messages: saved }, 'histórico do WhatsApp sincronizado');
    return { chats: chats?.length ?? 0, messages: saved };
  } catch (err) {
    logger?.warn?.({ err }, 'falha ao sincronizar o histórico do WhatsApp');
    return { chats: 0, messages: saved, error: String(err?.message ?? err) };
  }
};

/** nomes que o WhatsApp manda depois (contatos atualizados) */
export const updateContactNames = async ({ sb, churchId, contacts = [] }) => {
  for (const contact of contacts ?? []) {
    const jid = contact?.id;
    const name = contact?.name || contact?.notify || contact?.verifiedName;
    if (!isSupportedChat(jid) || !name) continue;
    await sb.from('chat_threads').update({ name }).eq('church_id', churchId).eq('jid', jid).is('name', null);
  }
};

/** Lista de conversas (mais recentes primeiro). */
export const listThreads = async ({ sb, churchId, limit = 80 }) => {
  const { data, error } = await sb
    .from('chat_threads')
    .select('jid, phone, name, is_group, unread, last_body, last_direction, last_at')
    .eq('church_id', churchId)
    .order('last_at', { ascending: false })
    .limit(limit);
  if (error) {
    // mensagem clara quando o SQL do espelho ainda não rodou
    if (String(error.message || '').includes('chat_threads')) {
      throw new Error('Falta rodar o SQL do espelho no Supabase (db/para-colar/06-espelho-whatsapp.sql).');
    }
    throw error;
  }
  return data ?? [];
};

/** Histórico de uma conversa (ordem cronológica). */
export const listMessages = async ({ sb, churchId, jid, limit = 200 }) => {
  const { data, error } = await sb
    .from('chat_messages')
    .select('id, jid, phone, body, direction, is_group, author, push_name, created_at')
    .eq('church_id', churchId)
    .eq('jid', jid)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).reverse();
};

/** Zera o contador de não lidas ao abrir a conversa. */
export const markThreadRead = async ({ sb, churchId, jid }) => {
  const { error } = await sb
    .from('chat_threads')
    .update({ unread: 0 })
    .eq('church_id', churchId)
    .eq('jid', jid);
  if (error) throw error;
  return { ok: true };
};
