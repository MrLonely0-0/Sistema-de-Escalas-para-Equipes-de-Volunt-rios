import test from 'node:test';
import assert from 'node:assert/strict';

import { extractText, isDirectChat, listChats, phoneFromJid, storeMessage } from '../src/chat.js';

test('phoneFromJid tira o sufixo e o device', () => {
  assert.equal(phoneFromJid('5581999998888@s.whatsapp.net'), '5581999998888');
  assert.equal(phoneFromJid('5581999998888:12@s.whatsapp.net'), '5581999998888');
  assert.equal(phoneFromJid(undefined), '');
});

test('isDirectChat ignora grupo, status e lista de transmissão', () => {
  assert.equal(isDirectChat('5581999998888@s.whatsapp.net'), true);
  assert.equal(isDirectChat('123456-789@g.us'), false);
  assert.equal(isDirectChat('status@broadcast'), false);
  assert.equal(isDirectChat(undefined), false);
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

const fakeSb = (rows = []) => {
  const inserted = [];
  return {
    inserted,
    from: () => ({
      insert: async (row) => {
        inserted.push(row);
        return { error: null };
      },
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: async () => ({ data: rows, error: null }),
          }),
        }),
      }),
    }),
  };
};

test('storeMessage grava mensagem recebida e ignora grupo', async () => {
  const sb = fakeSb();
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
  assert.equal(sb.inserted[0].body, 'Bom dia!');
  assert.equal(sb.inserted[0].phone, '5581999998888');
  assert.equal(sb.inserted[0].direction, 'in');
  assert.equal(sb.inserted[0].push_name, 'Ana');
  assert.equal(sb.inserted[0].wa_id, 'ABC');
  assert.equal(sb.inserted[0].church_id, 'church-1');
  assert.match(sb.inserted[0].created_at, /^20\d\d-/);

  await storeMessage({
    sb,
    churchId: 'church-1',
    direction: 'in',
    message: { key: { remoteJid: '123-456@g.us', id: 'X' }, message: { conversation: 'grupo' } },
  });
  assert.equal(sb.inserted.length, 1);
});

test('listChats agrupa a última mensagem por conversa', async () => {
  const rows = [
    { jid: 'a@s.whatsapp.net', phone: '5581999998888', body: 'última', direction: 'in', push_name: 'Ana', created_at: '2026-12-30T10:00:00Z' },
    { jid: 'a@s.whatsapp.net', phone: '5581999998888', body: 'anterior', direction: 'out', push_name: null, created_at: '2026-12-30T09:00:00Z' },
    { jid: 'b@s.whatsapp.net', phone: '5581888887777', body: 'oi', direction: 'out', push_name: null, created_at: '2026-12-30T08:00:00Z' },
  ];

  const chats = await listChats({ sb: fakeSb(rows), churchId: 'c1' });
  assert.equal(chats.length, 2);
  assert.equal(chats[0].lastBody, 'última');
  assert.equal(chats[0].count, 2);
  assert.equal(chats[0].name, 'Ana');
  assert.equal(chats[1].phone, '5581888887777');
});
