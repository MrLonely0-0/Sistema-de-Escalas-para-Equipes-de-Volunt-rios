/* =========================================================
   WhatsApp — envio gratuito por link (wa.me)
   ---------------------------------------------------------
   Hoje o app usa o modo "link": monta a mensagem pronta e abre
   o WhatsApp do próprio aparelho (funciona no Android, iOS e
   desktop, sem custo e sem servidor). Quando a igreja tiver o
   WhatsApp Cloud API liberado, basta trocar `mode` em
   Configurações → WhatsApp: os textos já saem daqui.
   ========================================================= */

import type { ChurchSettings, ScheduleEvent, Volunteer } from './types';

export const onlyDigits = (value: string): string => (value || '').replace(/\D/g, '');

/** Normaliza para o formato aceito pelo wa.me: 55 + DDD + número. */
export const normalizePhone = (phone: string): string => {
  const digits = onlyDigits(phone);
  if (!digits) return '';
  // já veio com DDI
  if (digits.length >= 12 && digits.startsWith('55')) return digits;
  // números brasileiros: 10 (fixo) ou 11 (celular) dígitos
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if (digits.length === 12 || digits.length === 13) return digits;
  return digits;
};

export const isValidPhone = (phone: string): boolean => {
  const digits = onlyDigits(phone);
  return digits.length === 10 || digits.length === 11 || (digits.length >= 12 && digits.startsWith('55'));
};

/** Formata para exibição: (81) 99841-2233 */
export const formatPhone = (phone: string): string => {
  const digits = onlyDigits(phone).replace(/^55/, '');
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return phone;
};

/** Link gratuito de conversa com mensagem pré-preenchida. */
export const waLink = (phone: string, message = ''): string => {
  const target = normalizePhone(phone);
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${target}${text}`;
};

/** Abre o WhatsApp em nova aba (ou no app, em dispositivos móveis). */
export const openWhatsApp = (phone: string, message = ''): void => {
  const url = waLink(phone, message);
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  if (!win) window.location.href = url;
};

/* ------------------------- mensagens ------------------------- */

const signature = (settings?: ChurchSettings) =>
  settings?.whatsappSignature ? `\n\n_${settings.whatsappSignature}_` : '';

export const messageSchedule = (
  volunteer: Volunteer,
  event: ScheduleEvent,
  roleName: string,
  settings?: ChurchSettings,
): string =>
  [
    `Olá, ${volunteer.name.split(' ')[0]}! Tudo bem?`,
    '',
    `Você está na escala de *${event.title}*`,
    `📅 ${event.date.split('-').reverse().join('/')} às ${event.startTime}`,
    `🎯 Função: ${roleName}`,
    `📍 ${event.location}`,
    '',
    'Confirme sua presença no app assim que puder. Se não conseguir servir, abra uma troca por lá.',
    signature(settings),
  ].join('\n');

export const messageAvailability = (volunteer: Volunteer, monthLabel: string, settings?: ChurchSettings): string =>
  [
    `Olá, ${volunteer.name.split(' ')[0]}!`,
    '',
    `Ainda não recebemos sua disponibilidade para *${monthLabel}*.`,
    'São 2 minutinhos no app: marque os dias que você pode servir para a liderança montar a escala.',
    '',
    'Deus te abençoe!',
    signature(settings),
  ].join('\n');

export const messageApproval = (request: { name: string }, settings?: ChurchSettings): string =>
  [
    `Olá, ${request.name.split(' ')[0]}!`,
    '',
    'Seu acesso ao app da MEPB foi aprovado. 🎉',
    'No primeiro acesso use a senha temporária que a liderança enviou e depois troque por uma sua.',
    '',
    'Qualquer dúvida, fale com a secretaria.',
    signature(settings),
  ].join('\n');

export const messageGeneric = (name: string, body: string, settings?: ChurchSettings): string =>
  [`Olá, ${name.split(' ')[0]}!`, '', body, signature(settings)].join('\n');
