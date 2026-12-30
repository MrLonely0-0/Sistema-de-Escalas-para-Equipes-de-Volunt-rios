import { supabase, WHATSAPP_SERVICE_URL } from './supabase';

export interface WhatsAppStatus {
  status: 'starting' | 'qr' | 'connected' | 'disconnected' | 'error';
  connected: boolean;
  qr: string | null;
  phone: string | null;
  name: string | null;
  lastError: string | null;
  lastRun: string | null;
  lastRunResult: { sent?: number; skipped?: number; problems?: string[]; reason?: string } | null;
  settings: { autoRemind: boolean; remindOnEventDay: boolean; remindTime: string } | null;
  /** fila de mensagens dos últimos 7 dias (null quando o serviço não informa) */
  queue: { pending: number; processing: number; sent: number; failed: number; cancelled: number } | null;
  /** último envio tentado — mostra na tela se falhou e por quê */
  lastSend?: { at: string; phone: string; ok: boolean; error: string | null } | null;
  /** resumo do histórico que o celular mandou no pareamento */
  history?: { chats: number; messages: number; at: string } | null;
}

export interface BroadcastRecipient {
  name: string;
  phone: string;
  volunteerId?: string;
  /** mensagem própria desta pessoa (opcional; senão usa o texto do envio) */
  text?: string;
}

export interface BroadcastResult {
  ok: boolean;
  /** mensagens que entraram na fila agora */
  queued: number;
  /** já tinham recebido esta campanha (dedupe) e foram ignoradas */
  skipped: number;
  invalid: { phone: string; name: string; reason: string }[];
  connected: boolean;
}

export const whatsappServiceEnabled = Boolean(WHATSAPP_SERVICE_URL);

/** erro com o status HTTP, para distinguir "desconectado" de "serviço fora do ar" */
export class WhatsAppRequestError extends Error {
  status?: number;
  disconnected: boolean;
  network: boolean;

  constructor(message: string, options: { status?: number; disconnected?: boolean; network?: boolean } = {}) {
    super(message);
    this.name = 'WhatsAppRequestError';
    this.status = options.status;
    this.disconnected = Boolean(options.disconnected);
    this.network = Boolean(options.network);
  }
}

const base = WHATSAPP_SERVICE_URL.replace(/\/+$/, '');

const authHeader = async () => {
  if (!supabase) throw new Error('Supabase não configurado');
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Sessão expirada — entre novamente.');
  return { Authorization: `Bearer ${token}` };
};

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  if (!base) throw new Error('Integração de WhatsApp não configurada.');
  const headers = await authHeader();
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      ...init,
      headers: { ...headers, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });
  } catch {
    // no Render gratuito o serviço dorme depois de ~15 min: a primeira chamada
    // acorda ele e pode estourar antes da resposta
    throw new WhatsAppRequestError(
      'Não consegui falar com o serviço de WhatsApp. Ele pode estar acordando — tente de novo em 30 segundos.',
      { network: true },
    );
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = body as { error?: string; disconnected?: boolean };
    throw new WhatsAppRequestError(detail?.error || `Falha (${res.status})`, {
      status: res.status,
      disconnected: detail?.disconnected,
    });
  }
  return body as T;
};

export const fetchWhatsAppStatus = () => request<WhatsAppStatus>('/status');

export const disconnectWhatsApp = () => request<{ ok: boolean }>('/logout', { method: 'POST' });

/** inicia/reinicia a sessão do Baileys e gera um novo QR Code */
export const connectWhatsApp = () => request<{ ok: boolean; status: string }>('/connect', { method: 'POST' });

/** contadores da fila de envio */
export const fetchWhatsAppQueue = () =>
  request<{ pending: number; processing: number; sent: number; failed: number; cancelled: number }>('/queue');

export const testWhatsApp = (phone: string) =>
  request<{ ok: boolean; error?: string }>('/test', { method: 'POST', body: JSON.stringify({ phone }) });

export const runWhatsAppNow = () =>
  request<{ sent?: number; skipped?: number; reason?: string }>('/run', { method: 'POST' });

/**
 * Envio em massa (boas-vindas, pedido de disponibilidade, comunicado).
 * O serviço grava cada mensagem na fila e envia aos poucos (4–9 s entre uma e
 * outra), então a resposta é "quantas entraram na fila", não "quantas saíram".
 * `dedupePrefix` evita mandar a mesma campanha duas vezes para a mesma pessoa.
 */
export const broadcastWhatsApp = (payload: {
  text: string;
  recipients: BroadcastRecipient[];
  dedupePrefix?: string;
}) =>
  request<BroadcastResult>('/broadcast', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export interface SingleSendResult {
  ok: boolean;
  /** 1 quando saiu na hora pelo WhatsApp conectado */
  sent: number;
  /** 1 quando ficou na fila (WhatsApp desconectado ou falha momentânea) */
  queued: number;
  channel: 'direct' | 'queue';
  connected?: boolean;
}

/**
 * Envia para UMA pessoa. Se o WhatsApp está conectado sai na hora; senão entra
 * na fila e o consumidor tenta de novo (até 3 vezes).
 */
export const sendWhatsAppNow = (payload: {
  phone: string;
  text: string;
  name?: string;
  volunteerId?: string;
}) =>
  request<SingleSendResult>('/send', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

/* ------------------------------------------------------------------ */
/* Espelho das conversas (aba WhatsApp → Conversas)                    */
/* ------------------------------------------------------------------ */

export interface ChatThread {
  jid: string;
  phone: string;
  name: string | null;
  is_group: boolean;
  unread: number;
  last_body: string | null;
  last_direction: 'in' | 'out' | null;
  last_at: string;
}

export interface ChatMessage {
  id: string;
  jid: string;
  phone: string;
  body: string;
  direction: 'in' | 'out';
  is_group?: boolean;
  author?: string | null;
  push_name?: string | null;
  created_at: string;
}

export const fetchWhatsAppChats = () =>
  request<{ chats: ChatThread[]; connected: boolean; history: { chats: number; messages: number; at: string } | null }>(
    '/chats',
  );

export const fetchWhatsAppChatMessages = (jid: string) =>
  request<{ messages: ChatMessage[] }>(`/chats/messages?jid=${encodeURIComponent(jid)}`);

/** marca a conversa como lida (zera o contador) */
export const markWhatsAppChatRead = (jid: string) =>
  request<{ ok: boolean }>('/chats/read', { method: 'POST', body: JSON.stringify({ jid }) });

/** responde dentro da conversa (sai pelo número da igreja) */
export const sendWhatsAppChat = (payload: { jid?: string; phone?: string; text: string }) =>
  request<{ ok: boolean; message: ChatMessage | null }>('/chats/send', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

/** manda uma mensagem para o próprio número conectado (diagnóstico de envio) */
export const selfTestWhatsApp = () =>
  request<{ ok: boolean; phone: string; error: string | null }>('/self-test', { method: 'POST' });
