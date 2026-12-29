import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from './env';

/**
 * Modo nuvem (Supabase). Se as variáveis não estiverem definidas o app roda
 * em modo demonstração (localStorage), exatamente como antes.
 */
const url = env('VITE_SUPABASE_URL');
const anonKey = env('VITE_SUPABASE_ANON_KEY');

/**
 * A chave do navegador precisa ser **publishable** (`sb_publishable_...`) ou a
 * legacy `anon` (`eyJ...` com role `anon`). A secret/service_role bypassa RLS e
 * o Supabase recusa a chamada com "Forbidden use of secret API key in browser".
 */
export const keyLooksSecret = (key: string): boolean => {
  if (!key) return false;
  if (key.startsWith('sb_secret_')) return true;
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64)) as { role?: string };
      return payload.role === 'service_role';
    } catch {
      return false;
    }
  }
  return false;
};

const secretInBrowser = keyLooksSecret(anonKey);

export const isCloud = Boolean(url && anonKey) && !secretInBrowser;

/** Mensagem para a tela de login quando a chave é a errada (secret no navegador). */
export const configError = secretInBrowser
  ? 'A chave configurada no site é a secret key (service_role) e o navegador não pode usá-la. ' +
    'No Render, troque VITE_SUPABASE_ANON_KEY pela Publishable key (sb_publishable_...) e faça um novo deploy.'
  : '';

export const supabase: SupabaseClient | null = isCloud
  ? createClient(url as string, anonKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export const CHURCH_SLUG = env('VITE_CHURCH_SLUG', 'mepb');

/** Endereço do serviço de WhatsApp Web (QR Code). Vazio = integração desligada. */
export const WHATSAPP_SERVICE_URL = env('VITE_WHATSAPP_SERVICE_URL');

export const AVATAR_BUCKET = 'avatars';

/** Envia a foto para o Storage e devolve a URL pública. */
export const uploadAvatar = async (churchId: string, volunteerId: string, file: File): Promise<string> => {
  if (!supabase) throw new Error('Supabase não configurado');
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace('jpeg', 'jpg');
  const path = `${churchId}/${volunteerId}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: true,
    contentType: file.type || 'image/jpeg',
  });
  if (error) throw error;
  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  return data.publicUrl;
};

/** Lê a foto escolhida como data URL (modo demonstração, sem Storage). */
export const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

/** Reduz a foto antes de subir (máx. 512 px, JPEG ~85%). */
export const shrinkImage = async (file: File, max = 512): Promise<File> => {
  if (!file.type.startsWith('image/') || typeof document === 'undefined') return file;
  const dataUrl = await fileToDataUrl(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = dataUrl;
  });
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  if (scale === 1 && file.size < 400_000) return file;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) return file;
  return new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
};
