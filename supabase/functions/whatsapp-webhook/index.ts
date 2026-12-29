// ============================================================================
// GET/POST /functions/v1/whatsapp-webhook
// ----------------------------------------------------------------------------
// Recebe os eventos da Meta: status (sent → delivered → read → failed) e
// mensagens recebidas (útil para abrir a janela de 24h e responder).
//
// Deploy sem JWT (a Meta não manda Authorization):
//   supabase functions deploy whatsapp-webhook --no-verify-jwt
//
// Variáveis:
//   WA_VERIFY_TOKEN  string que você inventa e cola no painel da Meta
//   WA_APP_SECRET    App Secret (Project → Settings → Basic)
// ============================================================================

import { createClient } from 'npm:@supabase/supabase-js@2';

/** valida o header X-Hub-Signature-256 = sha256=HMAC(appSecret, bodyBruto) */
const validSignature = async (body: string, header: string | null, secret: string) => {
  if (!header?.startsWith('sha256=') || !secret) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  const expected = Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const received = header.slice('sha256='.length);
  // comparação em tempo constante
  if (received.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ received.charCodeAt(i);
  return diff === 0;
};

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // 1) verificação do webhook (a Meta chama uma vez, com GET)
  if (req.method === 'GET') {
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    const challenge = url.searchParams.get('hub.challenge');
    if (mode === 'subscribe' && token && token === Deno.env.get('WA_VERIFY_TOKEN')) {
      return new Response(challenge ?? 'ok', { status: 200 });
    }
    return new Response('forbidden', { status: 403 });
  }

  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });

  const raw = await req.text();
  const secret = Deno.env.get('WA_APP_SECRET') ?? '';
  if (secret && !(await validSignature(raw, req.headers.get('x-hub-signature-256'), secret))) {
    return new Response('invalid signature', { status: 401 });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response('bad json', { status: 400 });
  }

  for (const entry of body?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      const value = change?.value ?? {};

      // 2) status de entrega/leitura
      for (const status of value.statuses ?? []) {
        const patch: Record<string, string> = { status: status.status === 'read' ? 'delivered' : status.status };
        if (status.status === 'failed') {
          patch.status = 'failed';
          patch.error = status.errors?.[0]?.title ?? 'falha no envio';
        }
        await supabase.from('message_log').update(patch).eq('provider_id', status.id);
      }

      // 3) mensagem recebida do voluntário → notificação para a liderança
      for (const msg of value.messages ?? []) {
        const from: string = msg.from;
        const text: string = msg.text?.body ?? `[${msg.type}]`;
        const { data: volunteer } = await supabase
          .from('volunteers')
          .select('id, church_id, name')
          .eq('phone', from)
          .maybeSingle();
        if (volunteer) {
          await supabase.from('notifications').insert({
            church_id: volunteer.church_id,
            volunteer_id: volunteer.id,
            title: `WhatsApp de ${volunteer.name}`,
            body: text.slice(0, 500),
            kind: 'system',
          });
        }
      }
    }
  }

  return new Response('ok', { status: 200 });
});
