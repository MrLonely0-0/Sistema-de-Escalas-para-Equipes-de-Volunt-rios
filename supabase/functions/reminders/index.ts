// ============================================================================
// POST /functions/v1/reminders   (cron diário)
// ----------------------------------------------------------------------------
// Lembrete 24h antes do culto para quem está escalado.
// Também pode cobrar disponibilidade do mês seguinte (opcional).
//
// Deploy sem JWT e agende no Supabase (Database → Cron Jobs) ou no
// cron-job.org, mandando o header x-cron-secret:
//   supabase functions deploy reminders --no-verify-jwt
//   supabase secrets set CRON_SECRET=uma-string-bem-aleatoria
//
// Templates aprovados na Meta (categoria utility):
//   lembrete_24h      Olá, {{1}}! Amanhã você serve em {{2}} às {{3}}.
//                     Função: {{4}}. Chegue 40 minutos antes. 🙏
//   disponibilidade   Olá, {{1}}! Já abriu a disponibilidade de {{2}}.
//                     Leva 2 minutos no app: {{3}}
// ============================================================================

import { createClient } from 'npm:@supabase/supabase-js@2';

const onlyDigits = (raw: string) => (raw || '').replace(/\D/g, '');
const normalizePhone = (raw: string) => {
  const d = onlyDigits(raw);
  if (!d) return '';
  if (d.startsWith('55')) return d;
  return d.length === 10 || d.length === 11 ? `55${d}` : d;
};

const sendTemplate = async (
  token: string,
  phoneId: string,
  version: string,
  to: string,
  name: string,
  params: string[],
) =>
  fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'template',
      template: {
        name,
        language: { code: 'pt_BR' },
        components: [{ type: 'body', parameters: params.map((text) => ({ type: 'text', text })) }],
      },
    }),
  });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Use POST', { status: 405 });

  const secret = Deno.env.get('CRON_SECRET') ?? '';
  if (secret && req.headers.get('x-cron-secret') !== secret) {
    return new Response('forbidden', { status: 403 });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const token = Deno.env.get('WA_TOKEN');
  const phoneId = Deno.env.get('WA_PHONE_ID');
  const version = Deno.env.get('WA_API_VERSION') ?? 'v21.0';

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const { data: events, error } = await supabase
    .from('events')
    .select('id, church_id, title, event_date, start_time, churches(name, whatsapp_mode)')
    .eq('event_date', tomorrow)
    .eq('status', 'published');
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });

  let sent = 0;
  let skipped = 0;
  const problems: string[] = [];

  for (const event of events ?? []) {
    const church = (event as any).churches;
    if (!church || church.whatsapp_mode !== 'cloud' || !token || !phoneId) {
      skipped++;
      continue;
    }

    const { data: slots } = await supabase
      .from('event_slots')
      .select('volunteer_id, volunteers(name, phone), role_functions(name)')
      .eq('event_id', event.id)
      .in('status', ['assigned', 'confirmed'])
      .not('volunteer_id', 'is', null);

    for (const slot of slots ?? []) {
      const volunteer = (slot as any).volunteers;
      const role = (slot as any).role_functions?.name ?? 'equipe';
      const to = normalizePhone(volunteer?.phone ?? '');
      if (!to) {
        skipped++;
        continue;
      }

      // não manda duas vezes no mesmo dia para o mesmo evento
      const startOfDay = new Date().toISOString().slice(0, 10);
      const { data: already } = await supabase
        .from('message_log')
        .select('id')
        .eq('volunteer_id', slot.volunteer_id)
        .eq('channel', 'wa_cloud')
        .gte('created_at', `${startOfDay}T00:00:00Z`)
        .ilike('body', `%${event.title}%`)
        .limit(1);
      if (already?.length) {
        skipped++;
        continue;
      }

      const firstName = (volunteer?.name ?? '').trim().split(/\s+/)[0] || 'amigo(a)';
      const res = await sendTemplate(token, phoneId, version, to, 'lembrete_24h', [
        firstName,
        event.title,
        String(event.start_time).slice(0, 5),
        role,
      ]);
      const result = await res.json().catch(() => ({}));
      const ok = res.ok;

      await supabase.from('message_log').insert({
        church_id: event.church_id,
        volunteer_id: slot.volunteer_id,
        phone: to,
        body: `Lembrete 24h · ${event.title}`,
        channel: 'wa_cloud',
        status: ok ? 'sent' : 'failed',
        provider_id: result?.messages?.[0]?.id ?? null,
        error: ok ? null : JSON.stringify(result?.error ?? result),
      });

      if (ok) sent++;
      else problems.push(`${volunteer?.name}: ${result?.error?.message ?? 'falha'}`);
    }
  }

  return new Response(JSON.stringify({ date: tomorrow, sent, skipped, problems }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
