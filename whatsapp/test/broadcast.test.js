import test from 'node:test';
import assert from 'node:assert/strict';

import {
  insertBroadcast,
  prepareRecipients,
  renderTemplate,
  sanitizePrefix,
} from '../src/broadcast.js';

test('renderTemplate troca nome, igreja e link', () => {
  assert.equal(
    renderTemplate('Oi {nome}! ({nome_completo}) — {igreja} — {link}', {
      name: 'Ana Clara Souza',
      churchName: 'Igreja MEPB',
      appUrl: 'https://app.exemplo.com/',
    }),
    'Oi Ana! (Ana Clara Souza) — Igreja MEPB — https://app.exemplo.com',
  );
});

test('renderTemplate sem nome cai em "amigo(a)"', () => {
  assert.equal(renderTemplate('Olá, {nome}!', { name: '' }), 'Olá, amigo(a)!');
});

test('renderTemplate normaliza telefone e descarta número inválido', () => {
  const { rows, invalid } = prepareRecipients({
    recipients: [
      { name: 'Ana Souza', phone: '(81) 99999-8888', volunteerId: 'v1' },
      { name: 'Sem fone', phone: '', volunteerId: 'v2' },
      { name: 'Ana de novo', phone: '5581999998888', volunteerId: 'v1' },
      { name: 'Bruno Lima', phone: '8133334444', volunteerId: 'v3' },
    ],
    text: 'Olá, {nome}!',
    churchName: 'MEPB',
  });

  assert.equal(rows.length, 2); // duplicado por telefone sai fora
  assert.equal(rows[0].recipient_phone, '5581999998888');
  assert.equal(rows[0].message_body, 'Olá, Ana!');
  assert.equal(rows[0].dedupe_key, null);
  assert.equal(rows[1].recipient_phone, '558133334444');
  assert.equal(invalid.length, 1);
  assert.equal(invalid[0].reason, 'telefone inválido');
});

test('dedupePrefix gera chave por pessoa e é higienizado', () => {
  const prefix = sanitizePrefix('Boas vindas 2026/12/29!');
  assert.equal(prefix, 'boasvindas20261229');

  const { rows } = prepareRecipients({
    recipients: [{ name: 'Ana', phone: '81999998888', volunteerId: 'v1' }],
    text: 'Oi {nome}',
    dedupePrefix: prefix,
  });
  assert.equal(rows[0].dedupe_key, `${prefix}:v1`);

  const semId = prepareRecipients({
    recipients: [{ name: 'Ana', phone: '81999998888' }],
    text: 'Oi {nome}',
    dedupePrefix: prefix,
  });
  assert.equal(semId.rows[0].dedupe_key, `${prefix}:5581999998888`);
});

/** client de Supabase falso: só o suficiente para insert/select */
const fakeSb = (existingKeys = []) => {
  const inserted = [];
  return {
    inserted,
    from: () => ({
      select: () => ({
        eq: () => ({
          like: async () => ({ data: existingKeys.map((k) => ({ dedupe_key: k })), error: null }),
        }),
      }),
      insert: (rows) => {
        inserted.push(...rows);
        return { select: async () => ({ data: rows.map((_, i) => ({ id: `q${i}` })), error: null }) };
      },
    }),
  };
};

test('insertBroadcast enfileira com status pending e evita repetição', async () => {
  const rows = prepareRecipients({
    recipients: [
      { name: 'Ana', phone: '81999998888', volunteerId: 'v1' },
      { name: 'Bruno', phone: '81988887777', volunteerId: 'v2' },
    ],
    text: 'Bem-vindo, {nome}!',
    dedupePrefix: 'welcome:2026-12-29',
  }).rows;

  const sb = fakeSb(['welcome:2026-12-29:v1']);
  const result = await insertBroadcast({ sb, churchId: 'church-1', rows });

  assert.equal(result.queued, 1);
  assert.equal(result.skipped, 1);
  assert.equal(sb.inserted.length, 1);
  assert.equal(sb.inserted[0].recipient_name, 'Bruno');
  assert.equal(sb.inserted[0].message_body, 'Bem-vindo, Bruno!');
  assert.equal(sb.inserted[0].status, 'pending');
  assert.equal(sb.inserted[0].kind, 'manual');
  assert.equal(sb.inserted[0].church_id, 'church-1');
});

test('cada destinatário pode ter o próprio texto e mensagem vazia é descartada', () => {
  const { rows, invalid } = prepareRecipients({
    recipients: [
      { name: 'Ana', phone: '81999998888', text: 'Oi {nome}, seu culto é domingo' },
      { name: 'Bruno', phone: '81988887777' },
      { name: 'Carla', phone: '81977776666', text: '   ' },
    ],
    text: 'Mensagem padrão, {nome}',
    churchName: 'MEPB',
  });

  assert.equal(rows.length, 2);
  assert.equal(rows[0].message_body, 'Oi Ana, seu culto é domingo');
  assert.equal(rows[1].message_body, 'Mensagem padrão, Bruno');
  assert.equal(invalid.length, 1);
  assert.equal(invalid[0].reason, 'mensagem vazia');
});
