# WhatsApp — como funciona hoje, como automatizar e quanto custa

Existem **dois caminhos** e eles convivem: o app começa no **modo link** (grátis, zero servidor) e pode
evoluir para a **Cloud API oficial da Meta** quando a igreja quiser disparo automático.

| | **Modo link (`wa.me`)** | **Modo WhatsApp Web (QR Code)** | **Modo Cloud API (oficial)** |
| --- | --- | --- |
| Custo | **R$ 0**, para sempre | **R$ 0** (usa o número pareado) | tarifa por mensagem entregue (tabela abaixo) |
| Como envia | abre o WhatsApp do líder com o texto pronto; ele aperta enviar | o serviço `whatsapp/` envia sozinho, 24h antes e no dia | o servidor dispara sozinho |
| Risco | nenhum | **médio** (não oficial — use número secundário) | baixo (número oficial verificado) |
| Precisa de servidor | não | sim (serviço Node, grátis no Render) | sim (Edge Functions no Supabase) |
| Bom para | avisos pontuais | **lembretes automáticos com custo zero** | volume alto e garantia de entrega |

**Recomendação:** ligue a igreja no modo link agora e migre para a Cloud API só quando o volume de avisos
passar de ~20–30 por dia ou quando quiser lembrete automático sem ninguém apertar botão.

---

## 1. Modo link — já está pronto e funcionando

O app monta a mensagem com nome, culto, data, hora, função e assinatura, normaliza o número
(`(81) 99841-2233` → `5581998412233`) e abre `https://wa.me/<numero>?text=...`.

| Tela | Ação |
| --- | --- |
| Escalas / Detalhe do evento | “Avisar no WhatsApp” — lista os escalados com função e horário |
| Disponibilidade | “Cobrar N pendentes” — um clique por pessoa |
| Perfil do voluntário | “Mensagem” |
| Triagem / Acessos | primeiro contato, aprovação, senha temporária |
| Configurações → Automações | número oficial, assinatura, modo (link/cloud) e **teste de envio** |

Código: [`frontend/src/lib/whatsapp.ts`](../frontend/src/lib/whatsapp.ts) e
[`frontend/src/components/WhatsAppSheet.tsx`](../frontend/src/components/WhatsAppSheet.tsx).
Cada envio pode ser registrado em `message_log` com `channel = 'wa_link'` (o modo link também entra no
histórico quando o banco estiver ligado).

---

## 2. WhatsApp Web por QR Code (modo gratuito e automático)

É o modelo escolhido para começar: o ADM Master entra em **Configurações → Integrações → WhatsApp**, lê o
QR Code com o celular da igreja (WhatsApp → Aparelhos conectados) e o app passa a enviar sozinho:

- lembrete **um dia antes** do culto (a partir do horário configurado);
- lembrete **no dia** do culto (opcional);
- aviso de **cancelamento** quando o culto é cancelado.

Como funciona: um serviço Node (`whatsapp/`, biblioteca Baileys) mantém a sessão do WhatsApp Web, lê o estado
do app (`church_state`) e envia as mensagens. A sessão fica no Supabase (`whatsapp_session`), então reiniciar
o serviço não pede QR de novo; cada envio vai para `message_log` e é deduplicado — ninguém recebe duas vezes.

Deploy e variáveis: [`whatsapp/README.md`](../whatsapp/README.md).

> ⚠️ **Risco real:** Baileys não é a API oficial. Se o número for usado para disparos em massa, a Meta pode
> bloquear. Use um **chip secundário** da igreja e mantenha o uso humano (1 lembrete por culto). O número
> principal de atendimento continua no WhatsApp normal.

---

## 3. Cloud API oficial — o que é preciso

1. **Meta Business** (grátis) em <https://business.facebook.com> com o CNPJ ou documento da igreja.
2. **App no Meta for Developers** → produto *WhatsApp* → uma **conta WhatsApp Business (WABA)**.
3. **Número exclusivo** para o app. Pode ser um chip novo (R$ 20) ou um número fixo virtual. Se o número já
   estiver no WhatsApp comum, ele precisa ser migrado — o histórico do celular não vai junto.
4. **Verificação do negócio** (documento da igreja) — libera limites maiores e o nome verificado.
5. **Templates aprovados** (pt-BR, categoria **utility**) para tudo que sai fora da janela de 24h.
6. **Token permanente** de System User (não use o token temporário de 24h em produção).

### Templates sugeridos

```
escala_publicada     Olá, {{1}}! Você está na escala de {{2}} em {{3}} às {{4}}.
                     Função: {{5}}. Confirme sua presença no app.

lembrete_24h         Olá, {{1}}! Amanhã você serve em {{2}} às {{3}}.
                     Função: {{4}}. Chegue 40 minutos antes. 🙏

disponibilidade      Olá, {{1}}! Já abriu a disponibilidade de {{2}}.
                     Leva 2 minutos no app: {{3}}

troca_pendente       Olá, {{1}}! {{2}} pediu troca no culto de {{3}}.
                     Veja no app e responda quando puder.
```

> Regra prática da Meta: fora da janela de 24h desde a última mensagem do voluntário, **só template
> aprovado**. Dentro da janela, texto livre funciona.

---

## 4. Código pronto neste repositório

| Arquivo | O que faz |
| --- | --- |
| [`supabase/functions/whatsapp-send/index.ts`](../supabase/functions/whatsapp-send/index.ts) | envia texto/template, valida se quem chamou é líder+ da igreja, grava em `message_log` |
| [`supabase/functions/whatsapp-webhook/index.ts`](../supabase/functions/whatsapp-webhook/index.ts) | status (sent/delivered/failed), mensagens recebidas e verificação `hub.challenge` |
| [`supabase/functions/reminders/index.ts`](../supabase/functions/reminders/index.ts) | cron diário: lembrete 24h para quem está escalado, sem duplicar |
| [`supabase/README.md`](../supabase/README.md) | deploy, secrets, cron e testes com `curl` |

Deploy em três comandos:

```bash
supabase functions deploy whatsapp-send
supabase functions deploy whatsapp-webhook --no-verify-jwt
supabase functions deploy reminders --no-verify-jwt
```

O token da Meta fica **só** nos secrets do Supabase — nunca no frontend.

No app, o líder continua usando a mesma bandeja de envio: se `whatsapp_mode = 'cloud'`, o botão “enviar”
chama a função; se for `link`, abre o `wa.me`. Nada muda na operação da equipe.

---

## 5. Quanto custa (tarifa Brasil, vigente desde 01/10/2026)

A Meta cobra **por mensagem entregue**, por categoria e por país do destinatário:

| Categoria | Preço (BRL) | Observação |
| --- | --- | --- |
| **Utility** (lembrete de escala, confirmação) | **R$ 0,0350** | dentro ou fora da janela de 24h |
| **Marketing** (convite, divulgação) | R$ 0,3217 | sem desconto por volume |
| **Authentication** (código de login) | R$ 0,0350 | — |
| **Service** (resposta a quem escreveu) | R$ 0,0350 | **1.000 grátis por número/mês**, depois cobra |
| Reação/emoji e janela de anúncio “clique para WhatsApp” | R$ 0 | — |

Contas são cobradas em BRL se o país de faturamento for o Brasil. Só mensagens **entregues** contam.

**Na prática, para a MEPB** (≈ 150 voluntários, 1 lembrete por culto, 3 cultos/semana):

```
3 cultos × ~25 escalados × 4 semanas ≈ 300 mensagens utility/mês
300 × R$ 0,035 ≈ R$ 10,50 por mês
```

Continua barato — mas **não é zero**. Por isso o modo link existe: em avisos manuais o custo real é R$ 0.

---

## 6. Alternativas (e por que não)

| Solução | Custo | Risco | Quando faz sentido |
| --- | --- | --- | --- |
| **Link wa.me** | R$ 0 | nenhum | avisos manuais |
| **WhatsApp Web (QR/Baileys)** | R$ 0 + hospedagem grátis | médio (não oficial) | lembretes automáticos sem custo |
| **Cloud API (Meta direto)** | R$ 0,035/msg utility | baixo | volume alto, garantia de entrega |
| **Twilio / 360dialog / Gupshup** (BSPs) | US$ 0,005–0,01 + tarifa Meta | baixo | quando quiser suporte e painel prontos |
| **Evolution API / Baileys / Z-API** (não oficiais) | R$ 0 + hospedagem | **alto**: viola os termos e o número pode ser banido sem aviso | nunca no número oficial da igreja |

O risco de banir o número que a igreja usa para falar com todo mundo não compensa a economia de R$ 10/mês.

---

## 7. Boas práticas (LGPD + convivência)

- **Opt-in:** só envie para quem deixou o WhatsApp no cadastro e aceitou o termo.
- **Horário:** 8h–20h; nada depois do culto da noite.
- **Frequência:** 1 lembrete por evento + 1 cobrança de disponibilidade por mês, no máximo.
- **Assinatura:** o campo de Configurações entra no fim de cada mensagem.
- **Quem não tem WhatsApp:** o app mostra “sem WhatsApp” e a liderança liga ou usa o app.
- **Histórico:** no modo cloud tudo fica em `message_log` (quem, quando, status, erro). Isso também é prova
  de consentimento.
- **Sem spam de marketing:** convites e avisos institucionais, quando muito, 1 por mês — fora do fluxo de
  escala.

---

## 8. Checklist para ligar o modo automático

- [ ] número exclusivo da igreja separado do celular pessoal
- [ ] Meta Business verificada + app com produto WhatsApp
- [ ] templates `utility` aprovados em pt-BR (`lembrete_24h`, `escala_publicada`, `disponibilidade`)
- [ ] `WA_TOKEN`, `WA_PHONE_ID`, `WA_APP_SECRET`, `WA_VERIFY_TOKEN` nos secrets do Supabase
- [ ] webhook apontando para `.../functions/v1/whatsapp-webhook` e verificado (GET `hub.challenge`)
- [ ] cron diário do `reminders` com `x-cron-secret`
- [ ] `whatsapp_mode = 'cloud'` em `churches` (ou em Configurações → WhatsApp)
- [ ] teste com 2 voluntários antes de avisar a igreja toda
- [ ] conferir o consumo em **WhatsApp Manager → Insights de cobrança**

---

## 9. Fila de envio, links com token e anti-bloqueio

A partir desta versão o serviço **não envia mais no momento em que detecta o lembrete**:
ele **enfileira** e um consumidor envia com cuidado. Isso resolve três problemas de uma vez:
duplicidade (reinício do serviço), excesso de mensagens em sequência (bloqueio) e
mensagens perdidas quando o WhatsApp cai no meio do processo.

### 9.1 Fluxo

1. **Agendador** (a cada `REMINDER_INTERVAL_MS`, padrão 60 s) lê `church_state` e grava em
   `notification_queue`: escala publicada, lembrete D-1, lembrete no dia e cancelamento.
   Cada linha tem um `dedupe_key` único (`reminder:d1:<evento>:<voluntário>`), então o
   mesmo aviso nunca entra duas vezes.
2. **Consumidor** (a cada `QUEUE_INTERVAL_MS`, padrão 30 s) chama
   `claim_notifications()` — que faz `FOR UPDATE SKIP LOCKED` — e recebe até 5 mensagens
   marcadas como `processing`. Nenhum outro worker pega as mesmas.
3. Antes de enviar, valida o número com `onWhatsApp` (tenta com e sem o 9º dígito) e
   normaliza para `55DDDNÚMERO`.
4. Envia, espera 4–9 s aleatórios antes da próxima, e atualiza: `sent` (+ `sent_at`) ou
   `failed` com `error_message`. Falha volta para a fila em 5 min até `MAX_ATTEMPTS` (3).
5. O status da sessão também vai para `whatsapp_session (id='status')`, então o app mostra
   "conectado / aguardando QR" mesmo com o worker dormindo.

### 9.2 Links dentro da mensagem

Cada mensagem carrega um `action_token` (32 caracteres) e dois links:

```
https://SEU-APP/escala/confirmar/<token>          → marca a vaga como confirmada
https://SEU-APP/escala/indisponibilidade/<token>  → cria pedido de troca + avisa a liderança
```

A página é **pública** (sem login) e chama as funções `wa_token_*`, que são
`SECURITY DEFINER` e devolvem apenas os dados daquela vaga. O token é pessoal: outra pessoa
com o link age só sobre aquela escala.

### 9.3 Tabela

| Coluna | Para que serve |
| :--- | :--- |
| `kind` | `scale` (escala publicada), `reminder` (D-1/no dia), `cancel`, `test`, `manual` |
| `recipient_phone` | `55DDDNÚMERO` — o worker normaliza de novo antes de enviar |
| `message_body` | texto final já formatado (fica o histórico do que foi enviado) |
| `action_token` | token dos links de confirmar/troca (único) |
| `scheduled_at` | quando pode sair (o consumidor nunca pega o futuro) |
| `status` | `pending` → `processing` → `sent` / `failed` (ou `cancelled`) |
| `attempts` | tentativas feitas — trava em `MAX_ATTEMPTS` |
| `dedupe_key` | índice único que impede aviso repetido |

### 9.4 Ajustes de ritmo

| Variável | Padrão | Efeito |
| :--- | :--- | :--- |
| `QUEUE_INTERVAL_MS` | `30000` | de quanto em quanto tempo tenta enviar |
| `SEND_JITTER_MIN_MS` / `MAX_MS` | `4000` / `9000` | atraso aleatório entre envios |
| `MAX_ATTEMPTS` | `3` | tentativas antes de desistir |
| `RETRY_DELAY_MS` | `300000` | volta para a fila depois de falhar |
| `APP_URL` | — | base dos links com token (sem ela, a mensagem sai sem link) |

### 9.5 Cuide do número

A integração é por **WhatsApp Web (Baileys)**, não oficial. Para reduzir risco de bloqueio:
use um **número secundário**, com chip ativo há mais de 30 dias, mantenha conversas humanas
no mesmo aparelho, não dispare para listas grandes de uma vez e deixe o jitter como está.
### 9.6 Diagnóstico rápido do serviço

`GET /health` agora devolve o motivo da falha, sem abrir os logs:

```json
{
  "ok": true,
  "status": "error",
  "lastError": "tipo do erro",
  "hint": "o que fazer",
  "churchSlug": "mepb",
  "supabaseHost": "xxxx.supabase.co",
  "version": 2
}
```

| `status` | Significado |
| :--- | :--- |
| `starting` | subindo / reconectando — o QR aparece em seguida |
| `qr` | QR Code disponível em `/status` para ler no app |
| `connected` | sessão pareada e enviando |
| `disconnected` | alguém desconectou no celular — clique em **Conectar WhatsApp** |
| `error` | não conseguiu subir; veja `hint` |

O serviço também **se recupera sozinho**: depois de um erro ele tenta de novo a cada
minuto (até 5 min entre tentativas). Se você corrigir uma env ou rodar o SQL que faltava,
ele volta sem precisar redeploy.

## 10. Aba WhatsApp no app (boas-vindas e comunicados)

Além dos avisos automáticos de escala, o app tem uma **aba WhatsApp** no menu lateral
(visível para ADM Master/ADM). Ela concentra tudo o que envolve o número da igreja:

| Bloco | O que faz |
| :--- | :--- |
| **Conexão do WhatsApp** | status (conectado / aguardando QR / erro), QR Code, **Conectar**, **Desconectar**, contadores da fila e "enviar teste para mim" |
| **Enviar mensagem** | modelos *Boas-vindas*, *Pedir disponibilidade* e *Comunicado*; **Meus modelos** (criados pela igreja); texto editável; prévia igual ao celular |
| **Para quem enviar** | **Todos** os que têm WhatsApp válido ou **Escolher pessoas** (busca + caixa de seleção) |
| **Quem está alcançável** | quantos têm número, quem está sem número (com atalho para o perfil) |

Os mesmos blocos aparecem em **Configurações → Integrações** — são componentes únicos
(`frontend/src/components/WhatsAppConnect.tsx` e `WhatsAppMessenger.tsx`), então não existe
duas versões da mesma tela.

### 10.0 Meus modelos (mensagens criadas pela igreja)

Em **Enviar mensagem → Salvar texto como modelo**: você escreve a mensagem, dá um nome
(*Convite para o ensaio*, *Aviso de feriado*…) e ele fica salvo no banco (`church_state →
whatsAppTemplates`) para reutilizar a qualquer momento. Os marcadores `{nome}`, `{igreja}` e
`{link}` continuam sendo trocados na hora do envio; cada modelo pode ser excluído pelo ícone
de lixeira ao lado.

### 10.1 Como o envio sai

O navegador **não manda mensagem**: ele chama `POST /broadcast` no serviço, que grava uma
linha por pessoa em `notification_queue` (`kind = manual`). O consumidor da fila envia aos
poucos — 4–9 s de intervalo, até 3 tentativas, validando o número antes — exatamente como
os lembretes de escala. Se o WhatsApp estiver desconectado, as mensagens **esperam na fila**.

```json
POST /broadcast
{
  "text": "*Bem-vindo(a) à equipe, {nome}!* 🎉\n\n👉 Abra o app: {link}",
  "recipients": [{ "name": "Ana Souza", "phone": "(81) 99999-8888", "volunteerId": "..." }],
  "dedupePrefix": "welcome:2026-12-29"
}
```

* Marcadores trocados pelo serviço: `{nome}` (primeiro nome), `{nome_completo}`, `{igreja}`, `{link}`.
  A assinatura configurada em **Configurações → Automações** já entra no texto montado pelo app.
* `dedupePrefix` é opcional: com ele, quem já recebeu aquela campanha **não recebe de novo**
  (o app liga isso por padrão, com a data de hoje). A resposta traz `queued`, `skipped` e
  `invalid` — este último são os telefones que não passaram na validação.
* Limites: 4.000 caracteres e 500 destinatários por envio.
* Cada destinatário pode ter **texto próprio** (`recipients[].text`) — é assim que
  *Cobrar disponibilidade* manda o nome do mês e da pessoa certos.

### 10.1.1 Mensagem única: `POST /send`

Os botões que avisam **uma** pessoa (**Cobrar** em Disponibilidade, **Chamar no WhatsApp** e
*Enviar senha temporária* em Configurações → Acessos) chamam `POST /send` com
`{ phone, text, name?, volunteerId? }`. Se o WhatsApp está conectado, a mensagem sai na hora;
se a conexão caiu, ela entra na fila e o consumidor tenta de novo. Se o serviço estiver fora do
ar (ou a build não tiver `VITE_WHATSAPP_SERVICE_URL`), o app abre o `wa.me` com o texto pronto —
o botão nunca fica sem resposta.

### 10.2 Cadastro do número de cada pessoa

Cada pessoa ajusta o próprio WhatsApp em **Configurações → Minha conta** (o botão *Salvar
perfil* grava no banco). A liderança pode corrigir em **Voluntários → perfil da pessoa**.
Quem está sem número aparece na aba WhatsApp com atalho direto para completar o cadastro —
e não entra no envio até cadastrar.

## 11. Espelho das conversas (aba WhatsApp → Conversas)

A ideia é ter dentro do app a mesma visão do WhatsApp Web: **lista de conversas à esquerda**
(com busca, não lidas e grupos) e **a conversa à direita**, com histórico em bolhas e campo
para responder.

| Peça | O que faz |
| :--- | :--- |
| `syncFullHistory` + `messaging-history.set` | ao ler o QR, o celular envia o histórico de **conversas, contatos e mensagens**; o worker grava tudo |
| `contacts.upsert/update` | completam os nomes dos contatos |
| `messages.upsert` | grava em tempo real cada mensagem que **entra** e que **sai** |
| `chat_threads` | é a lista: nome, grupo, não lidas, última mensagem e horário |
| `chat_messages` | o histórico de cada conversa |
| `GET /chats` · `GET /chats/messages?jid=` · `POST /chats/read` · `POST /chats/send` | lista, histórico, "marcar como lida" e resposta pelo app |

A lista se atualiza sozinha (15 s) e a conversa aberta também (8 s). Abrir a conversa zera o
contador de não lidas.

**Limites honestos:**

* o histórico chega **no pareamento**. Se o número já estava pareado antes desta versão,
  desconecte e leia o QR de novo: o WhatsApp só manda histórico na hora do pareamento;
* **grupos** aparecem na lista e podem ser lidos (somente leitura) — o app não envia para grupo;
* mensagens sem texto (reação, recibo, "digitando") não entram; áudio, foto, vídeo, documento,
  contato e localização entram como marcador (`🎤 Mensagem de voz`, `📷 Foto`…);
* mensagem repetida (reconexão) não duplica: índice único em `wa_id`;
* o que chegar enquanto o serviço estiver **dormindo** (plano free do Render) não é recuperado.
  Mantenha o ping de 10 min no `/health` (seção 9.6) para ele ficar acordado.

### 11.0 Diagnóstico de "não envia"

1. **`POST /self-test`** manda uma mensagem para o **próprio número conectado** — se chegar no
   celular pareado, o envio está funcionando e o problema é o número de destino.
2. `GET /status` traz `lastSend` (`{ at, phone, ok, error }`), mostrado no cartão de conexão.
3. O número é conferido com `onWhatsApp` antes de cada envio: se não tiver WhatsApp (ou o
   **nono dígito** estiver diferente), a resposta é 400 com o motivo, em vez de "enviado".
4. Desconectado = **409**. Nada é enfileirado em silêncio nem abre o `wa.me`.

### 11.1 Tabela `chat_messages` (arquivo `05-conversas-whatsapp.sql`)

| Coluna | Para que serve |
| :--- | :--- |
| `jid` | conversa no formato `55DDDNÚMERO@s.whatsapp.net` |
| `direction` | `in` (recebida) ou `out` (enviada pelo número da igreja) |
| `body` | texto da mensagem |
| `push_name` | nome que o contato usa no WhatsApp |
| `wa_id` | id da mensagem no WhatsApp (evita duplicata) |
| `volunteer_id` | ligação com o cadastro, quando o telefone bate |

Quem escreve é o worker (`service_role`); o navegador só lê, e apenas ADM Master/ADM
(política `chat_messages_read`).

### 11.2 Quando a conexão cai

* **`POST /send` e `POST /chats/send` devolvem 409** com a mensagem "WhatsApp desconectado"
  em vez de fingir que enviou. O app mostra esse aviso e **não** joga mais a pessoa para o
  `wa.me` sem explicação (isso só acontece quando o serviço está fora do ar/dormindo).
* **`POST /connect` fecha a sessão anterior antes de abrir outra** — duas conexões com o
  mesmo pareamento derrubam a sessão, era a causa da "instabilidade".
* Um **vigia** roda a cada 60 s: se o status diz `connected` mas o socket morreu, ou se a
  sessão fica parada em `starting`, o worker reinicia sozinho.
* Mensagens que estavam na fila saem assim que o WhatsApp volta (jitter de 4–9 s).
