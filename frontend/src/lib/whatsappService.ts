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
}

export const whatsappServiceEnabled = Boolean(WHATSAPP_SERVICE_URL);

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
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { ...headers, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string })?.error || `Falha (${res.status})`);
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
