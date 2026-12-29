// ============================================================================
// POST /functions/v1/whatsapp-send
// ----------------------------------------------------------------------------
// Envia uma mensagem pelo WhatsApp Cloud API (oficial) e registra em message_log.
// Só líder, ADM ou ADM Master da igreja podem chamar.
//
// Body:
//   { churchId: uuid, phone: "5581999999999", volunteerId?: uuid,
//     template?: { name, language?, params: string[] },
//     body?: string }              // body só funciona dentro da janela de 24h
//
// Variáveis de ambiente (supabase secrets set NOME=valor):
//   WA_TOKEN      token permanente do app da Meta (System User)
//   WA_PHONE_ID   id do número no WhatsApp Business (não é o telefone!)
//   WA_API_VERSION (opcional, padrão v21.0)
// ============================================================================

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });

/** Só dígitos, com DDI. "(81) 99841-2233" → "5581998412233" */
const normalizePhone = (raw: string) => {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55')) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'Token ausente' }, 401);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // 1) quem está chamando (valida o JWT do usuário)
  const caller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await caller.auth.getUser();
  if (userError || !userData?.user) return json({ error: 'Sessão inválida' }, 401);

  const payload = await req.json().catch(() => null);
  const { churchId, phone, volunteerId, template, body } = payload ?? {};
  if (!churchId || !phone) return json({ error: 'churchId e phone são obrigatórios' }, 400);

  // 2) permissão: líder ou acima (a função é security definer, funciona com RLS ligada)
  const { data: allowed } = await caller.rpc('is_church_manager', { target: churchId });
  if (!allowed) return json({ error: 'Sem permissão para enviar nesta igreja' }, 403);

  // 3) configuração da igreja (número, assinatura, modo)
  const admin = createClient(supabaseUrl, serviceKey);
  const { data: church, error: churchError } = await admin
    .from('churches')
    .select('id, name, whatsapp_number, whatsapp_signature, whatsapp_mode')
    .eq('id', churchId)
    .single();
  if (churchError || !church) return json({ error: 'Igreja não encontrada' }, 404);

  const to = normalizePhone(phone);
  const signature = church.whatsapp_signature ? `\n\n_${church.whatsapp_signature}_` : '';
  const text = body ? `${body}${signature}` : '';

  // 4) modo link: não sai do servidor; devolve o wa.me para o app abrir
  if (church.whatsapp_mode === 'link') {
    const { data: logged } = await admin
      .from('message_log')
      .insert({
        church_id: churchId,
        volunteer_id: volunteerId ?? null,
        phone: to,
        body: text || `(template ${template?.name ?? '—'})`,
        channel: 'wa_link',
        status: 'prepared',
      })
      .select('id')
      .single();
    return json({
      mode: 'link',
      waLink: `https://wa.me/${to}?text=${encodeURIComponent(text)}`,
      messageLogId: logged?.id ?? null,
    });
  }

  // 5) modo cloud: dispara pela Graph API
  const token = Deno.env.get('WA_TOKEN');
  const phoneId = Deno.env.get('WA_PHONE_ID');
  const version = Deno.env.get('WA_API_VERSION') ?? 'v21.0';
  if (!token || !phoneId) {
    return json({ error: 'WA_TOKEN/WA_PHONE_ID não configurados no projeto' }, 500);
  }

  const message = template
    ? {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'template',
        template: {
          name: template.name,
          language: { code: template.language ?? 'pt_BR' },
          components: template.params?.length
            ? [{ type: 'body', parameters: template.params.map((t: string) => ({ type: 'text', text: t })) }]
            : undefined,
        },
      }
    : { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { body: text } };

  let response: Response;
  try {
    response = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
    });
  } catch (err) {
    await admin.from('message_log').insert({
      church_id: churchId,
      volunteer_id: volunteerId ?? null,
      phone: to,
      body: text || `(template ${template?.name ?? '—'})`,
      channel: 'wa_cloud',
      status: 'failed',
      error: String(err),
    });
    return json({ error: 'Falha de rede ao falar com a Meta' }, 502);
  }

  const result = await response.json().catch(() => ({}));
  const providerId = result?.messages?.[0]?.id ?? null;
  const ok = response.ok;

  await admin.from('message_log').insert({
    church_id: churchId,
    volunteer_id: volunteerId ?? null,
    phone: to,
    body: text || `(template ${template?.name ?? '—'})`,
    channel: 'wa_cloud',
    status: ok ? 'sent' : 'failed',
    provider_id: providerId,
    error: ok ? null : JSON.stringify(result?.error ?? result),
  });

  if (!ok) return json({ error: 'A Meta recusou o envio', detail: result?.error ?? result }, 502);
  return json({ mode: 'cloud', providerId, status: 'sent' });
});
