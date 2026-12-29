# Supabase — funções de WhatsApp

Três Edge Functions prontas para subir. Elas são o “servidor” mínimo que o app precisa: guardam o token da
Meta (nunca no frontend), registram tudo em `message_log` e respondem aos webhooks.

| Função | Rota | Autenticação | Para que serve |
| --- | --- | --- | --- |
| `whatsapp-send` | `POST /functions/v1/whatsapp-send` | JWT do usuário + `is_church_manager` | envia texto ou template; no modo `link` só devolve o `wa.me` |
| `whatsapp-webhook` | `GET/POST /functions/v1/whatsapp-webhook` | assinatura `X-Hub-Signature-256` | status (sent/delivered/failed) e mensagens recebidas |
| `reminders` | `POST /functions/v1/reminders` | header `x-cron-secret` | lembrete 24h para quem está escalado (cron diário) |

---

## 1. Deploy

```bash
npm i -g supabase            # ou npx supabase ...
supabase login
supabase link --project-ref <ref-do-projeto>

supabase functions deploy whatsapp-send
supabase functions deploy whatsapp-webhook --no-verify-jwt
supabase functions deploy reminders --no-verify-jwt
```

## 2. Segredos

```bash
# token permanente (System User) do app da Meta
# WA_PHONE_ID é o "Phone number ID" — NÃO é o telefone
# WA_APP_SECRET valida a assinatura do webhook
supabase secrets set \
  WA_TOKEN=EAA... \
  WA_PHONE_ID=123456789012345 \
  WA_VERIFY_TOKEN=mepb-webhook-2026 \
  WA_APP_SECRET=abc123... \
  WA_API_VERSION=v21.0 \
  CRON_SECRET=uma-string-aleatoria
```

`SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` já existem dentro das funções — não precisa configurar.

## 3. Testar o envio

```bash
curl -X POST "https://<ref>.supabase.co/functions/v1/whatsapp-send" \
  -H "Authorization: Bearer <access_token do líder>" \
  -H "Content-Type: application/json" \
  -d '{
    "churchId": "<uuid da igreja>",
    "phone": "81999999999",
    "body": "Teste do app MEPB ✅"
  }'
```

No modo `cloud` a resposta traz `providerId`; no modo `link` traz `waLink`. Nos dois casos o envio fica em
`message_log`.

## 4. Cron do lembrete

No painel: **Database → Cron Jobs → New job** (ou qualquer cron externo):

```sql
select net.http_post(
  url := 'https://<ref>.supabase.co/functions/v1/reminders',
  headers := jsonb_build_object('x-cron-secret', '<CRON_SECRET>', 'Content-Type', 'application/json'),
  body := '{}'::jsonb
);
```

Sugestão: todo dia às 9h (`0 9 * * *`, fuso `America/Recife`). O cron externo equivalente:

```
0 9 * * *  curl -s -X POST https://<ref>.supabase.co/functions/v1/reminders -H "x-cron-secret: <segredo>"
```

## 5. Templates que as funções usam

Precisam estar aprovados no WhatsApp Manager (categoria **utility**, idioma **pt_BR**):

```
lembrete_24h
  Olá, {{1}}! Amanhã você serve em {{2}} às {{3}}. Função: {{4}}.
  Chegue 40 minutos antes. 🙏

disponibilidade
  Olá, {{1}}! Já abriu a disponibilidade de {{2}}. Leva 2 minutos no app: {{3}}
```

## 6. Custo

O código não cobra nada; a Meta cobra por mensagem entregue (tarifa Brasil, out/2026):
**utility R$ 0,035**, marketing R$ 0,3217, serviço R$ 0,035 acima de **1.000 grátis por número/mês**.
Ou seja: lembrete 24h para ~150 pessoas por semana ≈ **R$ 21/mês**. Detalhes e comparação com o modo
gratuito (`wa.me`) em [`docs/whatsapp.md`](../docs/whatsapp.md).

## 7. Se não quiser Supabase Functions

O mesmo código roda em **Cloudflare Workers**, **Render** ou **Fly.io** — troque `Deno.serve` por `export
default { fetch }` (Workers) ou `app.post` (Express). O que importa é manter o token no servidor e gravar em
`message_log`.
