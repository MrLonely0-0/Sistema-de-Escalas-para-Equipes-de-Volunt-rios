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
| POST | `/send` | ADM Master / ADM | mensagem para UMA pessoa `{ phone, text, name?, volunteerId? }` — envia na hora se conectado, senão enfileira |
| POST | `/broadcast` | ADM Master / ADM | mensagem em massa (boas-vindas/comunicado) — grava na fila |

O JWT é validado com o Supabase Auth e o papel conferido em `memberships` — ninguém fora da liderança vê o QR.

## 6. Testar sem o app

```bash
# sinal de vida
curl https://mepb-whatsapp.onrender.com/health

# status (com o access_token do Supabase de um ADM)
curl -H "Authorization: Bearer $TOKEN" https://mepb-whatsapp.onrender.com/status | jq '.status, .phone'

# mensagem para uma pessoa (sai na hora se o WhatsApp está conectado)
curl -X POST https://mepb-whatsapp.onrender.com/send \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Ana","phone":"81999998888","text":"Olá, {nome}! Sua escala saiu."}'

# boas-vindas para várias pessoas (entra na fila e sai aos poucos)
curl -X POST https://mepb-whatsapp.onrender.com/broadcast \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"text":"Olá, {nome}! Que bom ter você na equipe 🙌","recipients":[{"name":"Ana","phone":"81999998888","volunteerId":"opcional"}]}'
```

## 7. Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| QR aparece e desaparece | o código expira em ~20 s | aguarde o próximo (a tela atualiza sozinha) |
| “WhatsApp não está conectado” | celular offline ou sessão encerrada no aparelho | abra Configurações → Integrações e leia o novo QR |
| Mensagens não saem | serviço dormindo, número sem WhatsApp, ou lembrete desligado | confira `/health`, o toggle de lembretes e o horário configurado |
| Desconectou sozinho | alguém usou “Desconectar” ou a Meta invalidou a sessão | pareie de novo |

---

## Fila, links com token e endpoints (v2)

```
app (React)  ──►  notification_queue (Supabase)  ──►  worker (este serviço)  ──►  WhatsApp
     ▲                    ▲                                  │
     └──── /status ◄──────┴── whatsapp_session (sessão) ◄────┘
```

* **O app nunca envia nada direto**: ele grava em `notification_queue` (ou o agendador
  do worker faz isso lendo `church_state`). O worker reivindica com
  `claim_notifications()` — `FOR UPDATE SKIP LOCKED`, então reinício/duas instâncias
  nunca duplicam envio.
* **Cada mensagem tem um `action_token`** e leva dois links: confirmar presença e
  pedir troca (`APP_URL/escala/confirmar/<token>` e `/escala/indisponibilidade/<token>`).
  As funções `wa_token_info`, `wa_token_confirm` e `wa_token_swap` são `SECURITY DEFINER`
  e só agem sobre a vaga daquele token.
* **Anti-bloqueio**: 4–9 s de atraso aleatório entre envios, `onWhatsApp` antes de
  mandar (trata o 9º dígito), no máximo 3 tentativas e volta para a fila em 5 min.

### Rotas

| Método | Rota | Quem pode | O que faz |
| :--- | :--- | :--- | :--- |
| GET | `/health` | público | ping para o Render/uptime monitor |
| GET | `/status` | ADM Master/ADM | status, QR (base64), número e contadores da fila |
| POST | `/connect` | ADM Master/ADM | inicia/reinicia a sessão e gera novo QR |
| POST | `/logout` | ADM Master/ADM | desconecta e apaga a sessão salva |
| POST | `/test` \| `/send-test` | ADM Master/ADM | envia mensagem de teste `{ phone, text? }` |
| GET | `/queue` | ADM Master/ADM | contadores: pending/processing/sent/failed |
| POST | `/run` | ADM Master/ADM | roda o ciclo agora (agenda + tenta enviar) |
| POST | `/send` | ADM Master/ADM | uma pessoa: `{ phone, text, name?, volunteerId? }` (na hora ou na fila) |
| POST | `/broadcast` | ADM Master/ADM | em massa: `{ text, recipients: [{name, phone, volunteerId, text?}], dedupePrefix? }` → entra na fila |
| GET | `/chats` | ADM Master/ADM | lista de conversas (`chat_threads`): nome, grupo, não lidas, última mensagem |
| GET | `/chats/messages?jid=` | ADM Master/ADM | histórico de uma conversa |
| POST | `/chats/read` | ADM Master/ADM | zera o contador de não lidas `{ jid }` |
| POST | `/chats/send` | ADM Master/ADM | responde uma conversa `{ jid \| phone, text }` (confere o nono dígito) |
| POST | `/self-test` | ADM Master/ADM | manda um teste para o **próprio número conectado** |

Autenticação: `Authorization: Bearer <jwt do Supabase>` **ou** `x-api-key: <WORKER_API_KEY>`
(quando a variável está definida, para cron/CI).

### Variáveis novas

`APP_URL`, `QUEUE_INTERVAL_MS`, `MAX_ATTEMPTS`, `RETRY_DELAY_MS`,
`SEND_JITTER_MIN_MS`, `SEND_JITTER_MAX_MS`, `WORKER_API_KEY` — todas em `.env.example`.

### Banco

Rode `db/para-colar/04-whatsapp-fila.sql` e `db/para-colar/05-conversas-whatsapp.sql` no SQL
Editor (quem instala do zero já tem tudo no `01-supabase-setup.sql`).

### Conversas dentro do app

O worker escuta `messages.upsert` e grava cada mensagem (recebida ou enviada) em
`chat_messages`, mantendo a lista em `chat_threads` (nome, grupo, não lidas, última
mensagem). Além disso ele liga `syncFullHistory` e trata `messaging-history.set` /
`contacts.upsert`: ao ler o QR, o celular manda o **histórico de conversas e contatos** e o
espelho já nasce preenchido. Limites: grupos entram na lista mas são somente leitura (o app
não envia para grupo), status é ignorado, mensagens sem texto (reação/recibo) não entram e o
que chegar enquanto o serviço estiver dormindo (plano free) não é recuperado — mantenha o
ping de 10 min no `/health`.
