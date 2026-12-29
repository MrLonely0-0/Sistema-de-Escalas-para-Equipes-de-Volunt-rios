import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildCancelText,
  buildReminderText,
  buildScaleText,
  normalizePhone,
  prettyDate,
} from '../src/templates.js';

test('normalizePhone completa o DDI e descarta lixo', () => {
  assert.equal(normalizePhone('(81) 99999-8888'), '5581999998888');
  assert.equal(normalizePhone('5581999998888'), '5581999998888');
  assert.equal(normalizePhone('8133334444'), '558133334444');
  assert.equal(normalizePhone(''), '');
  assert.equal(normalizePhone(null), '');
});

test('prettyDate devolve dia da semana sem depender do fuso', () => {
  assert.equal(prettyDate('2026-01-11'), 'domingo, 11/01');
  assert.equal(prettyDate('2026-01-13'), 'terça, 13/01');
  assert.equal(prettyDate(''), '');
});

test('mensagem de escala segue o formato com links de ação', () => {
  const text = buildScaleText({
    name: 'Ana Clara Souza',
    event: { title: 'Culto da Família', date: '2026-01-11', startTime: '18:30', location: 'Templo sede' },
    roleName: 'Louvor',
    responsavel: 'Pb. Vinícius',
    signature: 'Equipe MEPB',
    appUrl: 'https://app.exemplo.com/',
    token: 'tok123',
  });

  assert.match(text, /^\*📢 RECADO IMPORTANTE: Escala confirmada\*/);
  assert.match(text, /Ana, sua participação no evento \*Culto da Família\*, está confirmada\./);
  assert.match(text, /📆 \*Data:\* domingo, 11\/01 às 18:30/);
  assert.match(text, /📄 \*Função:\* Louvor/);
  assert.match(text, /Escala definida por: Pb\. Vinícius/);
  assert.match(text, /https:\/\/app\.exemplo\.com\/escala\/confirmar\/tok123/);
  assert.match(text, /https:\/\/app\.exemplo\.com\/escala\/indisponibilidade\/tok123/);
  assert.match(text, /_Equipe MEPB_$/);
});

test('sem token a mensagem não inventa links', () => {
  const text = buildScaleText({
    name: 'Rebeca',
    event: { title: 'Ensaio', date: '2026-02-01', startTime: '19:00' },
    appUrl: 'https://app.exemplo.com',
  });
  assert.ok(!text.includes('http'));
});

test('lembrete D-1 e do dia mudam o texto', () => {
  const base = { name: 'Rebeca Menezes', event: { title: 'Culto', date: '2026-01-12', startTime: '09:00' }, roleName: 'Recepção' };
  assert.match(buildReminderText({ ...base, kind: 'd1' }), /Amanhã você serve em \*Culto\*/);
  assert.match(buildReminderText({ ...base, kind: 'd0' }), /Hoje você serve em \*Culto\*/);
});

test('cancelamento menciona a data', () => {
  const text = buildCancelText({ event: { title: 'Culto Jovem', date: '2026-01-17', startTime: '20:00' }, roleName: 'Som' });
  assert.match(text, /foi \*cancelado\*/);
  assert.match(text, /sábado, 17\/01/);
  assert.match(text, /Sua função era: Som/);
});
