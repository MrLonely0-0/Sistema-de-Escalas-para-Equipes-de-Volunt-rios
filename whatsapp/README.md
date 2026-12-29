# WhatsApp Web (QR Code) — integração gratuita

Serviço pequeno em Node que mantém uma sessão de **WhatsApp Web** pareada por QR Code e envia, sem custo
por mensagem:

- **lembrete um dia antes** do culto (a partir do horário configurado);
- **lembrete no dia** do culto (opcional);
- **aviso de cancelamento** quando o culto é cancelado no app.

Quem abre o QR é o ADM Master/ADM, em **Configurações → Integrações → WhatsApp**.

> ⚠️ **Antes de usar:** esta integração usa a biblioteca não oficial *Baileys* (o mesmo mecanismo do WhatsApp
> Web). Funciona e é gratuita, mas **não** é a API oficial da Meta — use um **número secundário** da igreja,
> não o número principal de atendimento, e mantenha o tom humano nas mensagens (sem disparos em massa).
> Para volume alto ou garantia total, o caminho oficial é a Cloud API (`docs/whatsapp.md`).

---

## 1. O que ele faz

```
celular da igreja ──QR──► serviço (Render) ──► Supabase (church_state)
                                   │                    ▲
                                   └── mensagens ───────┘ app lê status e mostra o QR
```

- A sessão (credenciais + chaves) fica na tabela `whatsapp_session` do Supabase, então **reiniciar o serviço
  não exige ler o QR de novo**.
- Cada envio é registrado em `message_log` (`channel = 'wa_web'`) e deduplicado em `whatsapp_session(id='meta')`:
  reiniciar o serviço não manda mensagem repetida.
- O serviço lê as configurações do próprio app (`settings.autoRemind`, `remindOnEventDay`, `remindTime`) e o
  fuso da igreja (`America/Recife`).

## 2. Variáveis de ambiente

| Variável | De onde vem |
| --- | --- |
| `SUPABASE_URL` | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | idem (`service_role`) — **nunca** no frontend |
| `SUPABASE_ANON_KEY` | idem (`anon`) — usada para validar o login de quem abre o QR |
| `CHURCH_SLUG` | padrão `mepb` |
| `PORT` | o Render injeta automaticamente |
| `REMINDER_INTERVAL_MS` | padrão `60000` (1 min) |

Copie `.env.example` para `.env` se for rodar local.

## 3. Rodar local (opcional)

```bash
cd whatsapp
npm install
cp .env.example .env      # preencha as chaves
npm start                 # http://localhost:3000/health
```

Para o app local apontar para esse serviço: `VITE_WHATSAPP_SERVICE_URL=http://localhost:3000` em
`frontend/.env.local`.

## 4. Subir no Render

1. **New → Blueprint** (ou Web Service) apontando para este repositório.
2. Root directory: `whatsapp` · Build: `npm install` · Start: `npm start` · Runtime: **Node**.
3. Preencha `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` (e `CHURCH_SLUG=mepb`).
4. Health check: `/health`.
5. Copie a URL do serviço (ex.: `https://mepb-whatsapp.onrender.com`) e coloque no frontend como
   `VITE_WHATSAPP_SERVICE_URL`, depois faça o redeploy do site.

O arquivo [`render.yaml`](./render.yaml) já tem esse blueprint pronto.

### Sobre o plano free do Render

- O serviço **dorme após ~15 minutos** sem requisição. Como o app consulta o status de 5 em 5 segundos quando
  a aba de Integrações está aberta, ele acorda sozinho nesse momento; fora disso, um ping externo
  (cron-job.org, 1x a cada 10 min, em `/health`) mantém a sessão viva e os lembretes pontuais.
- Se isso incomodar, o plano pago mais barato (US$ 7/mês) resolve. Alternativas gratuitas para processo
  sempre ligado: Oracle Cloud Free Tier (VM), um Raspberry Pi na igreja, ou Fly.io (pago por uso, ~US$ 2).

## 5. Endpoints

| Método | Rota | Quem pode | O que faz |
| --- | --- | --- | --- |
| GET | `/health` | público | sinal de vida (usado pelo Render e pelo cron) |
| GET | `/status` | ADM Master / ADM (JWT) | estado da conexão + QR em data URL |
| POST | `/logout` | ADM Master / ADM | desfaz o pareamento e gera novo QR |
| POST | `/test` | ADM Master / ADM | envia uma mensagem de teste |
| POST | `/run` | ADM Master / ADM | roda os lembretes agora (útil para conferir) |

O JWT é validado com o Supabase Auth e o papel conferido em `memberships` — ninguém fora da liderança vê o QR.

## 6. Testar sem o app

```bash
# sinal de vida
curl https://mepb-whatsapp.onrender.com/health

# status (com o access_token do Supabase de um ADM)
curl -H "Authorization: Bearer $TOKEN" https://mepb-whatsapp.onrender.com/status | jq '.status, .phone'
```

## 7. Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| QR aparece e desaparece | o código expira em ~20 s | aguarde o próximo (a tela atualiza sozinha) |
| “WhatsApp não está conectado” | celular offline ou sessão encerrada no aparelho | abra Configurações → Integrações e leia o novo QR |
| Mensagens não saem | serviço dormindo, número sem WhatsApp, ou lembrete desligado | confira `/health`, o toggle de lembretes e o horário configurado |
| Desconectou sozinho | alguém usou “Desconectar” ou a Meta invalidou a sessão | pareie de novo |
