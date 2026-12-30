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

/* =========================================================
   Mensagens em massa (aba WhatsApp)
   ---------------------------------------------------------
   O texto é montado aqui, com marcadores, e enviado para o
   serviço em `whatsapp/`. Ele troca {nome}/{igreja}/{link} por
   pessoa e enfileira — quem envia é o worker, com intervalo
   aleatório de 4–9 s entre mensagens (evita bloqueio).
   ========================================================= */

/** URL pública do app (usada nos links das mensagens) */
export const appBaseUrl = (): string => (typeof window === 'undefined' ? '' : window.location.origin);

/**
 * Troca os marcadores pelos dados de quem recebe.
 * Marcadores: {nome} (primeiro nome), {nome_completo}, {igreja}, {link}.
 */
export const renderMessage = (
  text: string,
  vars: { name?: string; churchName?: string; appUrl?: string } = {},
): string => {
  const full = (vars.name ?? '').trim();
  const first = full.split(/\s+/)[0] || 'amigo(a)';
  return String(text ?? '')
    .replace(/\{nome_completo\}/gi, full)
    .replace(/\{nome\}/gi, first)
    .replace(/\{igreja\}/gi, (vars.churchName ?? '').trim() || 'nossa igreja')
    .replace(/\{link\}/gi, (vars.appUrl ?? appBaseUrl()).replace(/\/+$/, ''));
};

export type MessageTemplateId = 'welcome' | 'availability' | 'announcement';

export interface MessageTemplate {
  id: MessageTemplateId;
  /** rótulo do botão na aba WhatsApp */
  label: string;
  description: string;
  text: (opts: { churchName: string; appUrl: string; signature?: string }) => string;
}

const closing = (signature?: string) => (signature ? `\n\n_${signature}_` : '');

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    id: 'welcome',
    label: 'Boas-vindas',
    description: 'Primeiro contato com quem acabou de entrar na equipe',
    text: ({ churchName, appUrl, signature }) =>
      [
        '*Bem-vindo(a) à equipe, {nome}!* 🎉',
        '',
        `Que alegria ter você servindo com a gente na ${churchName}. A partir de agora o app do time é o seu canal para tudo:`,
        '',
        '1️⃣ *Minha agenda* — veja quando e onde você serve',
        '2️⃣ *Disponibilidade* — marque os dias em que pode servir',
        '3️⃣ *Trocas* — se não puder comparecer, avise a liderança pelo app',
        '',
        `👉 *Abra o app e faça seu primeiro acesso:* ${appUrl}`,
        'Seu login é este WhatsApp e o e-mail que você cadastrou. Qualquer dúvida, é só responder aqui.',
        '',
        '_Que Deus te abençoe!_',
      ].join('\n') + closing(signature),
  },
  {
    id: 'availability',
    label: 'Pedir disponibilidade',
    description: 'Lembrete para a equipe marcar os dias do mês',
    text: ({ churchName, appUrl, signature }) =>
      [
        'Olá, {nome}! 🙏',
        '',
        'Estamos montando a escala do próximo mês e contamos com você.',
        '',
        `👉 *Marque sua disponibilidade:* ${appUrl}/app/disponibilidade`,
        'São 2 minutinhos: escolha os dias em que pode servir e pronto.',
        '',
        `_Equipe ${churchName}_`,
      ].join('\n') + closing(signature),
  },
  {
    id: 'announcement',
    label: 'Comunicado',
    description: 'Aviso livre para o grupo que você escolher',
    text: ({ churchName, signature }) =>
      [
        'Olá, {nome}! 📣',
        '',
        'Escreva aqui o aviso que a equipe precisa receber.',
        '',
        `_Equipe ${churchName}_`,
      ].join('\n') + closing(signature),
  },
];

export const templateById = (id: MessageTemplateId): MessageTemplate =>
  MESSAGE_TEMPLATES.find((t) => t.id === id) ?? MESSAGE_TEMPLATES[0];
