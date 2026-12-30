import test from 'node:test';
import assert from 'node:assert/strict';

import {
  extractText,
  isDirectChat,
  isGroupJid,
  isSupportedChat,
  listThreads,
  markThreadRead,
  phoneFromJid,
  storeMessage,
  syncHistory,
} from '../src/chat.js';

test('phoneFromJid tira o sufixo e o device', () => {
  assert.equal(phoneFromJid('5581999998888@s.whatsapp.net'), '5581999998888');
  assert.equal(phoneFromJid('5581999998888:12@s.whatsapp.net'), '5581999998888');
  assert.equal(phoneFromJid(undefined), '');
});

test('conversas aceitas no espelho: individual e grupo (sem status)', () => {
  assert.equal(isDirectChat('5581999998888@s.whatsapp.net'), true);
  assert.equal(isDirectChat('123456-789@g.us'), false);
  assert.equal(isGroupJid('123456-789@g.us'), true);
  assert.equal(isSupportedChat('123456-789@g.us'), true);
  assert.equal(isSupportedChat('status@broadcast'), false);
  assert.equal(isSupportedChat(undefined), false);
});

test('extractText entende texto, legenda e mídia', () => {
  assert.equal(extractText({ message: { conversation: 'oi' } }), 'oi');
  assert.equal(extractText({ message: { extendedTextMessage: { text: 'olá' } } }), 'olá');
  assert.equal(extractText({ message: { imageMessage: { caption: 'foto do culto' } } }), 'foto do culto');
  assert.equal(extractText({ message: { audioMessage: {} } }), '🎤 Mensagem de voz');
  assert.equal(extractText({ message: { stickerMessage: {} } }), '🏷️ Figurinha');
  assert.equal(extractText({ message: { reactionMessage: { text: '👍' } } }), '');
  assert.equal(extractText({}), '');
});

/** Supabase falso: guarda inserts/upserts e responde as leituras mais usadas */
const fakeSb = ({ thread = null, threads = [], messages = [] } = {}) => {
  const inserted = [];
  const upserted = [];
  const updated = [];
  return {
    inserted,
    upserted,
    updated,
    from: (table) => ({
      insert: async (row) => {
        inserted.push({ table, row });
        return { error: null };
      },
      upsert: async (row) => {
        upserted.push({ table, row });
        return { error: null };
      },
      update: (patch) => {
        updated.push({ table, patch });
        const chain = {};
        chain.eq = () => chain;
        chain.is = () => chain;
        chain.then = (resolve) => resolve({ error: null });
        return chain;
      },
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: thread, error: null }),
            order: () => ({ limit: async () => ({ data: messages, error: null }) }),
          }),
          order: () => ({ limit: async () => ({ data: threads, error: null }) }),
          is: async () => ({ error: null }),
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
    }),
  };
};

test('storeMessage grava a mensagem e atualiza a lista de conversas', async () => {
  // conversa antiga (antes da mensagem) para o last_body ser atualizado
  const sb = fakeSb({ thread: { unread: 2, name: null, last_at: '2025-01-01T10:00:00Z' } });
  await storeMessage({
    sb,
    churchId: 'church-1',
    direction: 'in',
    message: {
      key: { remoteJid: '5581999998888@s.whatsapp.net', id: 'ABC' },
      message: { conversation: 'Bom dia!' },
      pushName: 'Ana',
      messageTimestamp: 1767000000,
    },
  });

  assert.equal(sb.inserted.length, 1);
  const msg = sb.inserted[0].row;
  assert.equal(sb.inserted[0].table, 'chat_messages');
  assert.equal(msg.body, 'Bom dia!');
  assert.equal(msg.phone, '5581999998888');
  assert.equal(msg.direction, 'in');
  assert.equal(msg.push_name, 'Ana');
  assert.equal(msg.wa_id, 'ABC');
  assert.equal(msg.is_group, false);

  const thread = sb.upserted[0].row;
  assert.equal(sb.upserted[0].table, 'chat_threads');
  assert.equal(thread.unread, 3); // 2 + esta
  assert.equal(thread.name, 'Ana');
  assert.equal(thread.last_body, 'Bom dia!');
});

test('storeMessage guarda grupo com autor e sem telefone', async () => {
  const sb = fakeSb();
  await storeMessage({
    sb,
    churchId: 'church-1',
    direction: 'in',
    chatName: 'Equipe Louvor',
    message: {
      key: { remoteJid: '123-456@g.us', id: 'G1', participant: '5581888887777@s.whatsapp.net' },
      message: { conversation: 'ensaio às 19h' },
      pushName: 'Bruno',
      messageTimestamp: 1767000100,
    },
  });
  const msg = sb.inserted[0].row;
  assert.equal(msg.is_group, true);
  assert.equal(msg.phone, '');
  assert.equal(msg.author, '5581888887777');
  const thread = sb.upserted[0].row;
  assert.equal(thread.is_group, true);
  assert.equal(thread.name, 'Equipe Louvor');
});

test('storeMessage ignora status e mensagem sem texto', async () => {
  const sb = fakeSb();
  await storeMessage({
    sb,
    churchId: 'c',
    direction: 'in',
    message: { key: { remoteJid: 'status@broadcast', id: 'S' }, message: { conversation: 'oi' } },
  });
  await storeMessage({
    sb,
    churchId: 'c',
    direction: 'in',
    message: { key: { remoteJid: '5581999998888@s.whatsapp.net', id: 'R' }, message: { reactionMessage: {} } },
  });
  assert.equal(sb.inserted.length, 0);
});

test('syncHistory enche a lista com conversas do pareamento', async () => {
  const sb = fakeSb();
  const result = await syncHistory({
    sb,
    churchId: 'church-1',
    chats: [
      { id: '5581999998888@s.whatsapp.net', name: 'Ana', conversationTimestamp: 1767000000, unreadCount: 4 },
      { id: '123-456@g.us', subject: 'Louvor', conversationTimestamp: 1767000100 },
      { id: 'status@broadcast' },
    ],
    contacts: [{ id: '5581999998888@s.whatsapp.net', name: 'Ana Souza' }],
    messages: [
      {
        key: { remoteJid: '5581999998888@s.whatsapp.net', id: 'M1', fromMe: false },
        message: { conversation: 'Oi!' },
        messageTimestamp: 1767000000,
      },
    ],
  });

  assert.equal(result.chats, 3);
  assert.equal(result.messages, 1);
  const threadRows = sb.upserted.filter((u) => u.table === 'chat_threads').map((u) => u.row);
  // 2 conversas do pareamento (status@broadcast fora) + 1 do storeMessage da mensagem
  assert.equal(threadRows.length, 3);
  assert.equal(threadRows[0].name, 'Ana');
  assert.equal(threadRows[0].unread, 4);
  assert.equal(threadRows[1].is_group, true);
  // histórico antigo não conta como não lida
  assert.equal(sb.inserted[0].row.direction, 'in');
  assert.equal(threadRows.at(-1).unread, 0);
});

test('listThreads pede o SQL do espelho quando a tabela não existe', async () => {
  const failing = {
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: async () => ({
              data: null,
              error: { message: 'relation "public.chat_threads" does not exist' },
            }),
          }),
        }),
      }),
    }),
  };
  await assert.rejects(
    () => listThreads({ sb: failing, churchId: 'c1' }),
    /06-espelho-whatsapp\.sql/,
  );
});

test('markThreadRead zera as não lidas', async () => {
  const sb = fakeSb();
  const res = await markThreadRead({ sb, churchId: 'c1', jid: '5581999998888@s.whatsapp.net' });
  assert.equal(res.ok, true);
  assert.equal(sb.updated[0].patch.unread, 0);
});
