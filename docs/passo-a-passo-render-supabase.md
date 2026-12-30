# 🚀 Passo a passo — Supabase + Render (MEPB · Voluntários)

Guia **clicável, na ordem**, para colocar o app no ar de verdade (sem modo demo).
Tempo estimado: **25 a 35 minutos**. Custo nesse cenário: **R$ 0**.

```
   VOCÊ                          SUPABASE                      RENDER
   ────                          ────────                      ──────
 1. cria o banco  ───────────▶  projeto "mepb-voluntarios"
 2. cola o SQL 01 ───────────▶  tabelas + dados + bucket
 3. cria a conta master  ────▶  Authentication
 4. cola o SQL 02 ───────────▶  vira ADM Master
 5. pega URL + anon key  ◀────
 6. cria o site  ───────────────────────────────────────────▶  Static Site
 7. liga o WhatsApp  ───────────────────────────────────────▶  Web Service
```

> **Importante:** no print que você mandou, o Render está criando um **Web Service** com
> Language **Docker**. Isso **não** é o caminho recomendado para o app (ele dorme depois de
> 15 minutos sem uso e demora ~3 min para acordar). O app deve ser um **Static Site**.
> O passo 2.0 mostra como cancelar o serviço que você começou. O Docker continua válido
> como **plano B** (passo 2.7) e é o certo para o **serviço de WhatsApp** (passo 3).

---

## 🟢 Parte 1 — Banco de dados no Supabase

### 1.1 Criar o projeto

1. Abra 👉 https://supabase.com/dashboard e entre (pode usar "Continue with GitHub").
2. Clique em **New project** (ou **+ New project**).
3. Preencha:

| Campo | O que colocar |
| :--- | :--- |
| **Organization** | a sua (padrão) |
| **Project name** | `mepb-voluntarios` |
| **Database Password** | uma senha forte — **guarde no gerenciador de senhas** |
| **Region** | `South America (São Paulo)` |
| **Plan** | **Free** |

4. Clique em **Create new project** e espere ~2 minutos (barra "Setting up project").

### 1.2 Rodar o SQL do banco (arquivo **01**)

1. No menu da esquerda, clique em **SQL Editor** (ícone `>_`).
2. Clique em **+ New query**.
3. Abra o arquivo **`01-supabase-setup.sql`** (está na pasta do Drive que te enviei):
   - no Drive: clique com o botão direito → **Abrir com → Editor de texto**; ou baixe e abra no Bloco de Notas;
   - `Ctrl + A` → `Ctrl + C`.
4. Volte ao Supabase, clique dentro do editor branco e dê `Ctrl + V`.
5. Clique em **Run** (canto inferior direito, ou `Ctrl + Enter`).
6. Resultado esperado: **"Success. No rows returned"** ✅
   (Ele cria tabelas, políticas de segurança, funções, views, o bucket de fotos `avatars`
   e os dados iniciais da igreja `mepb` — departamentos, cultos e equipes.)

> Se aparecer erro em vermelho, copie a mensagem e me mande. O arquivo é idempotente:
> pode rodar de novo sem duplicar dados — inclusive **depois de um erro no meio**. Se você
> já colou uma versão anterior (que falhava em `near "limit"`), basta colar a versão atual
> do arquivo e rodar: ela completa o que faltou e não duplica nada.

### 1.3 Criar a conta do ADM Master

1. Menu esquerdo → **Authentication** → aba **Users**.
2. Clique em **Add user** → **Create new user**.
3. Preencha:
   - **Email:** `ve445360@gmail.com`
   - **Password:** a senha do Vinícius (mínimo 6, recomendado 8+). Sugestão: `Mepb#2027`
   - ✅ **Auto Confirm User** (obrigatório — sem isso o login falha)
4. Clique em **Create user**.

### 1.4 Rodar o SQL do primeiro acesso (arquivo **02**)

1. **SQL Editor** → **+ New query**.
2. Abra **`02-primeiro-acesso.sql`**, copie tudo e cole.
3. **Run** → **"Success. No rows returned"** ✅
   (Vincula a conta `ve445360@gmail.com` como **ADM Master** da igreja `mepb`.)

### 1.5 Deixar o login pronto para os voluntários

1. Menu esquerdo → **Authentication** → **Sign In / Providers** (ou **Providers**).
2. Em **Email**:
   - ✅ **Enable Email provider**
   - ✅ **Allow new users to sign up** → **ligado** (necessário para "Solicitar acesso")
   - ❌ **Confirm email** → **desligado**
     (o plano free envia pouquíssimos e-mails por hora e o cadastro travaria)
3. Clique em **Save**.

### 1.6 Configurar os endereços do app

> Faça isto **depois** do passo 2.3 (quando já souber a URL do Render). Se estiver
> fazendo na ordem, volte aqui no final — leva 30 segundos.

1. **Authentication** → **URL Configuration**.
2. **Site URL:** `https://mepb-voluntarios.onrender.com` (a URL que o Render te deu).
3. **Redirect URLs** → **Add URL** → `https://mepb-voluntarios.onrender.com/**`
   (e, se quiser testar no seu PC, também `http://localhost:5173/**`).
4. **Save**.

### 1.7 Copiar as duas chaves do app

1. Menu esquerdo → **Project Settings** (engrenagem) → **API** (ou **API Keys**).
   Atalho: o botão **Connect** no topo do projeto → aba **Server** → **Project URL** e
   **Publishable key**.
2. Copie e guarde:
   - **Project URL** → algo como `https://abcdefgh.supabase.co`
   - **Publishable key** (`sb_publishable_...`) **ou** a legacy **anon public** (`eyJ...`)

> ⚠️ **Os nomes do painel não são os nomes que o app usa.** O Supabase chama de
> `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_SECRET_KEY`; nosso app lê
> `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`. Use sempre os nomes do app:

| Supabase (modal Connect) | Vai no Render como | Onde |
| :--- | :--- | :--- |
| **Project URL** (`https://xxx.supabase.co`) | `VITE_SUPABASE_URL` | Static Site (público) |
| **Publishable key** (`sb_publishable_...`) ou **anon public** (`eyJ...`) | `VITE_SUPABASE_ANON_KEY` | Static Site (público) |
| **Secret key** (`sb_secret_...`) ou **service_role** | `SUPABASE_SERVICE_ROLE_KEY` | **só** no Web Service do WhatsApp |
| **JWKS URL** | — | não é usada |

> ⚠️ A chave **`service_role`** (em **Secret keys**) **nunca** vai no site. Ela só será
> usada no serviço de WhatsApp (parte 3) e deve ficar em segredo.

---

## 🔵 Parte 2 — O app no Render

### 2.0 Cancelar o Web Service Docker que você começou

No print, o serviço estava como **Language: Docker** (Web Service). Se ele já foi criado:

1. Abra https://dashboard.render.com → clique no serviço `mepb-voluntarios`.
2. **Settings** → role até o fim → **Delete Web Service** → confirme.
3. Siga o passo 2.1 para criar o **Static Site**.

> Se ainda está na tela de criação, apenas **volte** (`←`) e escolha **Static Site** no
> lugar de Web Service.

### 2.1 Criar o Static Site

1. https://dashboard.render.com → botão **+ New** (canto superior direito).
2. Escolha **Static Site** ✅ (não é Web Service, não é Blueprint).
3. **Connect a repository:** autorize o GitHub se pedir e escolha
   `MrLonely0-0/Sistema-de-Escalas-para-Equipes-de-Volunt-rios`.
4. Preencha exatamente assim:

| Campo no Render | Valor |
| :--- | :--- |
| **Name** | `mepb-voluntarios` |
| **Branch** | `main` |
| **Root Directory** | `frontend` |
| **Build Command** | `npm install && npm run build` |
| **Publish Directory** | `dist` |
| **Auto-Deploy** | `Yes` |

5. Clique em **Create Static Site** e aguarde o primeiro deploy (2–4 min).
   O log deve terminar com `✓ built in ...` e **"Your site is live"**.

### 2.2 Variáveis de ambiente (o que tira o app do modo demo)

1. No serviço → **Environment** (menu esquerdo) → **Add Environment Variable**.
2. Adicione as quatro:

| Key | Value |
| :--- | :--- |
| `VITE_SUPABASE_URL` | a **Project URL** do passo 1.7 |
| `VITE_SUPABASE_ANON_KEY` | a **anon public** do passo 1.7 |
| `VITE_CHURCH_SLUG` | `mepb` |
| `VITE_WHATSAPP_SERVICE_URL` | deixe **vazio por enquanto** (preenche no passo 4.1) |

3. **Save Changes**.

> 💡 Atalho: no Render, o botão **"+ Add from env"** aceita o bloco inteiro de uma vez —
> cole isto (trocando os dois valores pelos do passo 1.7):
>
> ```
> VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
> VITE_SUPABASE_ANON_KEY=eyJ...
> VITE_CHURCH_SLUG=mepb
> ```
>
> Não cole a `service_role`/Secret key aqui: tudo que começa com `VITE_` vai para o
> bundle público do site.
4. ⚠️ Static Site **não rebuilda sozinho** ao mudar variável:
   vá em **Manual Deploy** → **Clear build cache & deploy**.
   Sem esse passo o site continua em modo demo.

### 2.3 Conferir a URL

1. No topo do serviço aparece a URL, tipo `https://mepb-voluntarios.onrender.com`.
2. Abra em uma aba anônima: deve aparecer a **tela de login do MEPB** (verde-petróleo),
   **sem** a faixa "modo demonstração".
3. Volte ao passo **1.6** e cadastre essa URL no Supabase.

### 2.4 Rotas amigáveis (senão dá 404 ao recarregar)

1. No serviço → aba **Redirects/Rewrites**.
2. **Add Rule**:

| Campo | Valor |
| :--- | :--- |
| **Source** | `/*` |
| **Destination** | `/index.html` |
| **Action** | **Rewrite** |

3. **Save**. Teste abrindo `https://SUA-URL.onrender.com/escalas` e dando `F5`.

### 2.5 Primeiro login e troca de senha

1. Abra o site → **Entrar** com `ve445360@gmail.com` e a senha do passo 1.3.
2. Canto superior: o seu nome aparece com o selo **ADM Master**.
3. **Minha conta** (ou **Configurações → Perfil**) → **Trocar senha** → salve.
4. Na mesma tela, clique na foto → **Enviar foto** (o bucket `avatars` já foi criado no passo 1.2).

### 2.6 Liberar os voluntários

1. **Configurações → Pessoas com acesso**: convide/ajuste os papéis
   (**ADM**, **Líder**, **Voluntário**).
2. Quem se cadastrar em **"Solicitar acesso"** aparece para você aprovar.
3. Cada pessoa pode trocar a própria senha e colocar foto em **Minha conta**.

### 2.7 Plano B — se você realmente quiser Web Service + Docker

O repositório já tem o `frontend/Dockerfile` (nginx + SPA) e o `frontend/nginx.conf`.
Nesse modo as variáveis são lidas **em tempo de execução** (arquivo `env.js`), então
mudar uma env var **não exige rebuild** — basta **Manual Deploy → Deploy latest commit**.

| Campo | Valor |
| :--- | :--- |
| Tipo | **Web Service** |
| **Language** | **Docker** (como no seu print) |
| **Name** | `mepb-voluntarios` |
| **Branch** | `main` |
| **Region** | `Virginia (US East)` (ou Ohio; tanto faz) |
| **Root Directory** | `frontend` |
| **Dockerfile Path** | `Dockerfile` |
| **Health Check Path** | `/` |
| **Instance Type** | Free |

Depois: **Environment** com as mesmas quatro variáveis do passo 2.2 → **Create Web Service**.

> Contras: o plano free **dorme após 15 min** sem acesso (primeiro acesso depois disso
> leva ~30–60 s), e cada deploy recompila a imagem (~3 min). Por isso o **Static Site**
> é o recomendado para o app.

---

## 🟣 Parte 3 — Serviço de WhatsApp (QR Code dentro do app)

O app não fala com o WhatsApp diretamente: existe um **serviço separado** (Node) que
mantém a sessão do WhatsApp Web e envia os lembretes. Ele precisa de um **Web Service**.

### 3.1 Criar o serviço

1. https://dashboard.render.com → **+ New** → **Web Service**.
2. Repositório: `MrLonely0-0/Sistema-de-Escalas-para-Equipes-de-Volunt-rios`.
3. Preencha:

| Campo | Valor |
| :--- | :--- |
| **Name** | `mepb-whatsapp` |
| **Language** | **Node** |
| **Branch** | `main` |
| **Region** | `Virginia (US East)` |
| **Root Directory** | `whatsapp` |
| **Build Command** | `npm install` |
| **Start Command** | `npm start` |
| **Health Check Path** | `/health` |
| **Instance Type** | Free |

4. **Create Web Service**.

> Prefere Docker? Então **Language: Docker**, **Root Directory** `whatsapp`,
> **Dockerfile Path** `Dockerfile` (já incluído no repositório), health check `/health`.

### 3.2 Variáveis de ambiente do serviço

**Environment** → adicione:

| Key | Value |
| :--- | :--- |
| `SUPABASE_URL` | a **Project URL** (passo 1.7) |
| `SUPABASE_SERVICE_ROLE_KEY` | **service_role** / **Secret key** (Project Settings → API Keys) |
| `SUPABASE_ANON_KEY` | a **anon public** |
| `CHURCH_SLUG` | `mepb` |
| `APP_URL` | a URL do site (`https://mepb-voluntarios.onrender.com`) — é a base dos links de confirmar/troca |
| `REMINDER_INTERVAL_MS` | `60000` |
| `QUEUE_INTERVAL_MS` | `30000` |
| `LOG_LEVEL` | `info` |

`PORT` é injetado pelo Render automaticamente. **Não** coloque a `service_role` no site.

### 3.2.1 Rodar o SQL da fila (quem já tinha o banco antes)

Se você criou o banco **antes** desta versão, rode no SQL Editor:
`db/para-colar/04-whatsapp-fila.sql` (cria `notification_queue` e as funções
`claim_notifications`, `wa_token_info`, `wa_token_confirm`, `wa_token_swap`).
Quem roda o `01-supabase-setup.sql` agora já tem tudo.

### 3.3 Conferir se subiu

1. Abra `https://mepb-whatsapp.onrender.com/health` → deve responder
   `{"ok":true,"status":"starting"}` (ou `qr`).
2. Se der erro, veja **Logs** no Render: quase sempre é chave do Supabase errada.

### 3.4 Pegar o QR Code dentro do app

1. No app (Static Site) → **Configurações** → aba **Integrações** → cartão **WhatsApp**.
2. O cartão mostra o **QR Code** gerado pelo serviço. Se aparecer "serviço indisponível",
   veja o passo 3.3 (o serviço pode estar dormindo — o primeiro carregamento demora).
3. No celular da igreja: **WhatsApp → Aparelhos conectados → Conectar aparelho** → leia o QR.
4. O cartão muda para **Conectado** com o número. A sessão fica salva no Supabase
   (tabela `whatsapp_session`), então sobrevive a reinícios do Render.

> 📵 **Aviso importante:** essa integração usa WhatsApp Web **não oficial** (Baileys).
> Funciona e é gratuita, mas **não é homologada pelo WhatsApp** — existe risco de
> bloqueio. Use um **número secundário** da igreja, com **chip ativo há mais de 30 dias**,
> e não dispare mensagens em massa (o serviço já espaça os envios).

### 3.4.1 Aba WhatsApp: boas-vindas e comunicados

Depois de conectar, use a aba **WhatsApp** (menu lateral, só para ADM):

1. **Seu número** → **Configurações → Minha conta** → preencha o campo *WhatsApp* e clique
   em **Salvar perfil**. É esse número que recebe o teste e os avisos.
2. Aba **WhatsApp** → cartão **Conexão do WhatsApp** → **Enviar teste para mim** (aparece
   quando está conectado). Se a mensagem chegar, está tudo certo.
3. Ainda na aba **WhatsApp**, no bloco **Enviar mensagem**:
   1. escolha **Boas-vindas** (ou *Pedir disponibilidade* / *Comunicado*);
   2. ajuste o texto — `{nome}` vira o primeiro nome de cada pessoa;
   3. escolha **Todos** ou **Escolher pessoas**;
   4. **Enviar para N pessoas** → confirme.
4. As mensagens saem **aos poucos** (4–9 s entre uma e outra). O cartão de conexão mostra
   *Na fila* e *Enviadas (7 dias)*. Pode fechar o app: o serviço continua.

> Quem não tem número aparece no cartão **Quem está alcançável** com o atalho *cadastrar*.
> Cada pessoa também pode salvar o próprio número em **Minha conta**.

5. **Conversas dentro do app (espelho)**: rode `05-conversas-whatsapp.sql` e, se o seu banco já
   tinha o `05`, rode também `06-espelho-whatsapp.sql` (SQL Editor → Run). Abra a aba
   **WhatsApp → Conversas**: lista à esquerda (busca, não lidas, grupos), conversa à direita e
   campo para responder. **Para trazer as conversas antigas, desconecte e leia o QR de novo** —
   o WhatsApp só envia histórico no pareamento.
6. **Se não estiver enviando**: no cartão de conexão clique em **Testar envio para o próprio
   número**. Se chegar no celular pareado, o problema é o número de destino (confira o nono
   dígito no cadastro da pessoa); se não chegar, veja a linha **Último envio** com o motivo.
7. **Seus modelos**: escreva a mensagem, clique em **Salvar texto como modelo**, dê um nome e
   ele fica na lista *Meus modelos* — depois é só clicar e enviar.
8. Os botões **Cobrar** (Disponibilidade) e **Chamar no WhatsApp** (Configurações → Acessos)
   agora enviam pelo número conectado, sem abrir aba do WhatsApp. O ícone **↗** em cada linha
   continua abrindo o WhatsApp do seu aparelho, se preferir.

### 3.5 Lembretes automáticos

Em **Configurações → Notificações** você controla:

- aviso **na criação** da escala e no **cancelamento**;
- lembrete **D-1** (um dia antes) e **no dia** do culto;
- horário base dos lembretes.

O serviço verifica a agenda a cada `REMINDER_INTERVAL_MS` (60 s) e não repete mensagem
já enviada (dedupe de 10 dias).

### 3.6 Evitar que o serviço durma (plano free)

O Render free dorme após ~15 min sem requisições. Para a sessão do WhatsApp não cair:

1. Crie um monitor gratuito em https://uptimerobot.com (ou https://cron-job.org).
2. Monitore a URL `https://mepb-whatsapp.onrender.com/health` a cada **10 minutos**.

---

## 🔗 Parte 4 — Ligar o app ao serviço de WhatsApp (uma última vez)

### 4.1 Apontar o app para o serviço

1. Render → serviço **mepb-voluntarios** → **Environment**.
2. Edite `VITE_WHATSAPP_SERVICE_URL` → `https://mepb-whatsapp.onrender.com`.
3. **Save Changes** → **Manual Deploy** → **Clear build cache & deploy** (~2 min).
4. Recarregue o app → **Configurações → Integrações** → o cartão de WhatsApp agora
   mostra o **status real** (QR/conectado).

---

## ✅ Parte 5 — Checklist final

- [ ] SQL `01` rodou sem erro no Supabase
- [ ] Usuário `ve445360@gmail.com` criado com **Auto Confirm**
- [ ] SQL `02` rodou sem erro
- [ ] Static Site publicado e **sem** faixa de modo demo
- [ ] As 4 variáveis `VITE_*` preenchidas + **Clear build cache & deploy**
- [ ] Rewrite `/*` → `/index.html` ativo (F5 em `/escalas` não dá 404)
- [ ] Login do ADM Master funciona e o selo mostra **ADM Master**
- [ ] Senha trocada e foto de perfil enviada
- [ ] Site URL / Redirect URLs do Supabase apontando para a URL do Render
- [ ] Web Service `mepb-whatsapp` com `/health` em `ok`
- [ ] QR Code lido pelo celular → status **Conectado**
- [ ] Teste real: criar uma escala com você mesmo e receber a mensagem
- [ ] Monitor de 10 min no `/health` ativo

---

## 🧯 Se algo der errado

| Sintoma | Causa provável | Solução |
| :--- | :--- | :--- |
| **`Forbidden use of secret API key in browser`** | `VITE_SUPABASE_ANON_KEY` recebeu a **secret key** (`sb_secret_...` / service_role) | troque pela **Publishable key** (`sb_publishable_...`) no Render → Manual Deploy. O app agora avisa isso na própria tela de login |
| **`failed to read dockerfile: open Dockerfile: no such file or directory`** | o serviço é **Web Service / Docker** e o *Root Directory* está vazio (sem Dockerfile na raiz) | duas saídas: **(a)** Settings → **Root Directory** = `frontend` → Save → Manual Deploy; ou **(b)** criar um **Static Site** (recomendado). O repositório também ganhou um `Dockerfile` na raiz, então um novo deploy já funciona |
| **Banner "free instance will spin down with inactivity"** | é um **Web Service** (dorme ~15 min) | para o app use Static Site; o aviso é normal só no serviço de WhatsApp |
| **`syntax error at or near "limit"`** (linha ~863) | arquivo antigo, de antes da correção | use o **`01-supabase-setup.sql` atual** desta pasta (corrigido em 29/12). O erro ficou dentro da função e nada ficou pela metade: rode o arquivo novo inteiro |
| **`invalid input syntax for type uuid: ""`** | mesma coisa (arquivo antigo) | idem — o arquivo atual já corrige |
| App abre em **modo demonstração** | `VITE_SUPABASE_URL`/`ANON_KEY` vazias ou site não rebuildado | confira as 2 variáveis e faça **Clear build cache & deploy** |
| **404** ao recarregar uma página interna | falta o rewrite | passo 2.4 (`/*` → `/index.html`) |
| **E-mail ou senha incorretos** | conta não existe nesse projeto / senha diferente / não confirmada | 1) confira em **Authentication → Users** se o e-mail está lá; 2) se estiver, rode **`db/reset-senha.sql`** no SQL Editor (define a senha e confirma a conta); 3) confirme que o `VITE_SUPABASE_URL` do Render é do **mesmo projeto** (`supabase.com/dashboard/project/<ref>`) |
| **Igreja "mepb" não encontrada** | SQL `01` não rodou ou slug errado | rode o `01` e confira `VITE_CHURCH_SLUG=mepb` |
| Login funciona mas não aparece nada | RLS sem vínculo | rode o `02` de novo (ele corrige o vínculo do master) |
| **Não consigo aprovar solicitações** | papel diferente de ADM Master/ADM | confira em **Configurações → Pessoas com acesso** |
| Foto não sobe | bucket `avatars` ausente | rode o `01` de novo (ele recria o bucket e as políticas) |
| WhatsApp com "serviço indisponível" | serviço dormindo ou sem env vars | abra `/health`, veja **Logs** do Web Service |
| QR não aparece | sessão antiga corrompida | **Integrações → Desconectar** e recarregue (o serviço gera novo QR) |
| Mensagens não saem | WhatsApp desconectado no celular | reconecte o QR; confira **Configurações → Notificações** |
| Deploy falha em `npm ci` | lockfile fora de sincronia | use `npm install` (já é o build command do Static Site) |

---

## 💰 Custos e limites (plano free, 2026)

| Recurso | Free | Observação |
| :--- | :--- | :--- |
| Supabase | 2 projetos, 500 MB DB, 1 GB storage, 50k usuários | pausa após 7 dias **sem uso** (o app em uso diário mantém ativo) |
| Render Static Site | 100 GB de banda/mês, HTTPS, CDN | **não dorme** |
| Render Web Service | 750 h/mês, dorme após ~15 min | só o serviço de WhatsApp |
| WhatsApp (Baileys) | R$ 0 | número secundário; risco de bloqueio |

> Backup: o plano free do Supabase **não** faz backup automático. Uma vez por mês,
> use **Database → Backups** ou exporte pelo **SQL Editor** (`select * from church_state`)
> e guarde o arquivo. Se quiser, eu escrevo o script de exportação.

---

## 📎 Arquivos desta entrega

| Arquivo | Onde | Para que |
| :--- | :--- | :--- |
| `01-supabase-setup.sql` | pasta do Drive | colar no SQL Editor (passo 1.2) |
| `02-primeiro-acesso.sql` | pasta do Drive | colar no SQL Editor (passo 1.4) |
| `LEIA-ME.md` | pasta do Drive | resumo dos dois arquivos |
| `PASSO-A-PASSO-RENDER-E-SUPABASE.md` | pasta do Drive | este guia |
| `db/para-colar/` | repositório | mesmos SQL, versionados |
| `db/validate-local.py` | repositório | roda o SQL num Postgres de verdade antes de mandar para o Supabase |
| `frontend/Dockerfile` · `frontend/nginx.conf` | repositório | plano B (Web Service Docker) |
| `whatsapp/Dockerfile` | repositório | serviço de WhatsApp em Docker |
| `docs/banco-e-deploy.md` | repositório | referência técnica do banco |
| `docs/whatsapp.md` | repositório | rotas e comportamento do serviço |
