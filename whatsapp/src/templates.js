/**
 * Textos das mensagens de WhatsApp.
 *
 * Formatação rica do WhatsApp (negrito com *asteriscos*, itálico com _underline_)
 * + links diretos com token único — funciona em conexão por QR Code (Baileys),
 * onde botões nativos da API oficial não existem.
 *
 * Nada aqui fala com a rede: são funções puras (testáveis).
 */

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** 5581999999999 — DDI 55 + DDD + número (descarta tudo que não é dígito) */
export const normalizePhone = (raw) => {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55')) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
};

export const firstName = (name) => {
  const clean = String(name ?? '').trim();
  if (!clean) return '';
  const first = clean.split(/\s+/)[0];
  return /^(pr|pra|sr|sra|dr|dra)\.?$/i.test(first) ? clean.split(/\s+/).slice(0, 2).join(' ') : first;
};

/** "domingo, 12/01" a partir de "2025-01-12" (sem depender do fuso do servidor) */
export const prettyDate = (isoDate) => {
  const value = String(isoDate ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const [, m, d] = value.split('-');
  const weekday = WEEKDAYS[new Date(`${value}T12:00:00Z`).getUTCDay()];
  return `${weekday}, ${d}/${m}`;
};

export const hhmm = (time) => String(time ?? '').slice(0, 5);

const signatureLine = (signature) => (signature ? `\n\n_${signature}_` : '');

export const appLink = (appUrl, path) => `${String(appUrl ?? '').replace(/\/+$/, '')}${path}`;

const join = (lines) => lines.filter((line) => line !== null && line !== undefined).join('\n');

/* ------------------------------------------------------------------ */
/* 1. Escala publicada (mensagem principal, com links de ação)         */
/* ------------------------------------------------------------------ */
export const buildScaleText = ({ name, event, roleName, responsavel, signature, appUrl, token }) => {
  const links = [];
  if (token) {
    links.push('👉 *Confirmar ou trocar:*');
    links.push(appLink(appUrl, `/escala/confirmar/${token}`));
    links.push('');
    links.push('👉 *Incluir Indisponibilidade:*');
    links.push(appLink(appUrl, `/escala/indisponibilidade/${token}`));
  }

  return join([
    '*📢 RECADO IMPORTANTE: Escala confirmada*',
    '',
    `${firstName(name) || 'Amigo(a)'}, sua participação no evento *${event.title}*, está confirmada.`,
    '',
    `📆 *Data:* ${prettyDate(event.date)} às ${hhmm(event.startTime)}`,
    roleName ? `📄 *Função:* ${roleName}` : null,
    event.location ? `📍 *Local:* ${event.location}` : null,
    responsavel ? `Escala definida por: ${responsavel}` : null,
    '',
    'Caso necessite de ajustes, a opção de *solicitar troca* está disponível. Você também pode registrar sua indisponibilidade para o próximo mês.',
    '',
    '_Você recebeu esta mensagem porque sua participação está registrada na escala._',
    links.length ? '' : null,
    ...links,
  ]).concat(signatureLine(signature));
};

/* ------------------------------------------------------------------ */
/* 2. Lembrete D-1 e no dia                                            */
/* ------------------------------------------------------------------ */
export const buildReminderText = ({ name, event, roleName, kind, signature, appUrl, token }) => {
  const when = kind === 'd1' ? 'Amanhã' : 'Hoje';
  const closing =
    kind === 'd1'
      ? 'Chegue 40 minutos antes e, se não puder servir, avise a liderança hoje mesmo.'
      : 'Nos vemos daqui a pouco! Se algo mudou, avise a liderança.';

  return join([
    `Olá, ${firstName(name) || 'amigo(a)'}! 🙏`,
    '',
    `${when} você serve em *${event.title}*.`,
    `📅 ${prettyDate(event.date)} às ${hhmm(event.startTime)}`,
    roleName ? `🎯 Função: ${roleName}` : null,
    event.location ? `📍 ${event.location}` : null,
    '',
    closing,
    token ? `👉 *Confirmar presença:* ${appLink(appUrl, `/escala/confirmar/${token}`)}` : null,
  ]).concat(signatureLine(signature));
};

/* ------------------------------------------------------------------ */
/* 3. Culto cancelado                                                  */
/* ------------------------------------------------------------------ */
export const buildCancelText = ({ event, roleName, signature }) =>
  join([
    'Atenção, equipe! ⚠️',
    '',
    `O culto *${event.title}* de ${prettyDate(event.date)} às ${hhmm(event.startTime)} foi *cancelado*.`,
    roleName ? `Sua função era: ${roleName}.` : null,
    '',
    'Obrigado por servir — a liderança avisa quando houver nova data.',
  ]).concat(signatureLine(signature));
