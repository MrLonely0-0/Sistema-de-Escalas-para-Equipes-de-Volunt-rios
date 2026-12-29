# Banco de dados e deploy — Supabase + Render

> **Resumo:** banco e login no **Supabase** (São Paulo), site e serviço de WhatsApp no **Render**, tudo no plano
> gratuito. O app sai do modo demonstração assim que as variáveis `VITE_SUPABASE_*` estão definidas no build.

---

## 1. O que existe hoje

| Peça | Estado | Onde |
| --- | --- | --- |
| Esquema PostgreSQL | ✅ 31 tabelas + RLS + views + RPCs | `db/schema.sql` |
| Setup completo (schema + seed) | ✅ um arquivo para colar no SQL Editor | `db/supabase-setup.sql` |
| ADM Master (Vinícius Emanuel) | ✅ script pronto | `db/primeiro-acesso.sql` |
| Estado do app em produção | ✅ JSONB versionado em `church_state` | `db/schema.sql` seção 11 |
| Login real | ✅ Supabase Auth (e-mail + senha, redefinição por e-mail) | `frontend/src/lib/store.tsx` |
| Foto de perfil | ✅ Supabase Storage (bucket `avatars`) | `frontend/src/components/PhotoPicker.tsx` |
| Triagem de acessos | ✅ RPCs `approve_access` / `reject_access` | `db/schema.sql` |
| WhatsApp por QR Code | ✅ serviço Node + Baileys | `whatsapp/` |
| WhatsApp Cloud API (oficial) | ✅ opcional, pronto | `supabase/functions/` |

### Como os dados são gravados (importante)

O app guarda o estado de trabalho da igreja em **`church_state.data`** (JSONB, com `version` e
`updated_by`). Isso mantém **todas as telas funcionando exatamente como estão**, agora com dados
compartilhados, edição simultânea protegida por versão e atualização em tempo real (Supabase Realtime).
As tabelas normalizadas (`volunteers`, `events`, `event_slots`, …) continuam sendo a fonte para relatórios
SQL e para a fase 2 — quando cada tela passar a ler direto das tabelas.

> Escolha consciente: normalizar 100% a escrita exigiria reescrever as ~30 ações do app e as 22 telas de
> uma vez, com risco alto e sem ambiente para testar. A ponte entrega o app em produção hoje e mantém o
> caminho aberto — sem `pg_dump` manual e sem perder histórico.

---

## 2. Onde hospedar

| Peça | Serviço | Plano gratuito (2026) | Observação |
| --- | --- | --- | --- |
| Banco + Auth + Storage | **Supabase — São Paulo** | 500 MB, 2 projetos, 5 GB egress, 1 GB storage | pausa após 7 dias sem uso; sem backup automático |
| Site (React/Vite) | **Render — Static Site** | sim, com HTTPS e domínio próprio | build `npm run build`, pasta `dist` |
| WhatsApp (QR) | **Render — Web Service** | sim (dorme após ~15 min sem tráfego) | sessão fica no Supabase; ping em `/health` mantém vivo |
| Alternativa de banco | Neon + Clerk | 0,5 GB | só se quiser fugir do Supabase |
| Cloud API do WhatsApp | Meta | 1.000 mensagens de serviço/mês | ver `docs/whatsapp.md` |

---

## 3. Supabase — do zero ao ADM Master (15 min)

1. <https://supabase.com> → **New project**
   - **Region:** South America (São Paulo)
   - guarde a senha do banco e o `Project ref`
2. **SQL Editor → New query** → cole todo o [`db/supabase-setup.sql`](../db/supabase-setup.sql) → **Run**.
   Cria tabelas, políticas, funções, bucket de fotos, a igreja MEPB, os 6 ministérios, as 22 funções, os
   5 modelos de culto e os cultos dos próximos 14 dias.
3. **Authentication → Providers → Email:** ligado. Pode deixar **Confirm email desligado** no começo
   (a liderança aprova cada cadastro).
   Em **URL Configuration**, adicione `http://localhost:5173` e o domínio do app.
4. **Authentication → Users → Add user**

   ```
   e-mail: ve445360@gmail.com
   senha:  (defina uma forte no próprio painel)
   [x] Auto Confirm User
   ```

5. **SQL Editor** → cole [`db/primeiro-acesso.sql`](../db/primeiro-acesso.sql) → **Run**.
   Ele vincula o usuário ao voluntário “Vinícius Emanuel” com o papel **master** (ADM Master).
6. **Project Settings → API:** copie `Project URL` e `anon public key` para o frontend.
7. Entre no app, vá em **Minha conta** e troque a senha (a inicial é só para o primeiro acesso).

### Segurança

- A chave `anon` pode ir no frontend: quem protege é a **RLS**, ligada em todas as tabelas.
- A `service_role` só existe no serviço de WhatsApp (variável do Render) — nunca no site.
- `request_access()` é a única porta anônima. Para spam, ligue captcha (Turnstile) no Auth.
- Fotos ficam no bucket público `avatars`; o upload exige usuário autenticado.

### Papéis no banco

| Papel | Enxerga | Pode |
| --- | --- | --- |
| `master` | igreja inteira | tudo + papéis e vínculos |
| `admin` | igreja inteira | pessoas, escalas, relatórios, configurações |
| `leader` | ministérios que lidera | cultos/horários, escalas, pessoas, aprovações |
| `volunteer` | onde serve | agenda, disponibilidade, trocas, perfil |

Quem se cadastra pelo app entra como **pendente** até alguém aprovar em **Configurações → Acessos**.
O vínculo (membership) só é criado depois que a pessoa tem conta no Auth — o app avisa quando alguém
precisa se cadastrar primeiro.

---

## 4. Render

### 4.1 Site (Static Site)

1. **New → Static Site** → conecte este repositório.
2. **Root Directory:** `frontend` · **Build Command:** `npm install && npm run build` · **Publish Directory:** `dist`.
3. **Environment Variables:**

   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   VITE_CHURCH_SLUG=mepb
   VITE_WHATSAPP_SERVICE_URL=https://mepb-whatsapp.onrender.com
   ```
4. **Redirects/Rewrites** (SPA): `Source: /*` → `Destination: /index.html` → **Rewrite**.
5. Deploy e depois **Settings → Custom Domains** para `voluntarios.mepb.org.br`.

Sem as variáveis do Supabase o site sobe em **modo demonstração** — útil para testar, mas os dados ficam
no navegador de cada pessoa.

### 4.2 Serviço de WhatsApp (Web Service)

Está descrito em [`whatsapp/README.md`](../whatsapp/README.md) e tem blueprint pronto em
[`whatsapp/render.yaml`](../whatsapp/render.yaml): root `whatsapp`, start `npm start`, health check
`/health`, variáveis `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `CHURCH_SLUG`.

Depois do deploy, copie a URL do serviço para `VITE_WHATSAPP_SERVICE_URL` no site e faça o redeploy.

---

## 5. Pós-deploy: primeiros 30 minutos

1. Entrar com `ve445360@gmail.com` → **Minha conta** → trocar a senha.
2. **Minha conta** → foto de perfil.
3. **Configurações → Igreja**: nome, cidade, número oficial e assinatura.
4. **Configurações → WhatsApp**: escolher o modo (`link` ou serviço por QR).
5. **Departamentos** e **Dias & horários**: revisar o que veio do seed.
6. **Triagem**: aprovar quem já pediu acesso.
7. Convidar a liderança: cada pessoa **cria conta** em `/cadastro` e você aprova em **Acessos**.

---

## 6. Custos realistas

| Item | Grátis até | Depois |
| --- | --- | --- |
| Supabase Free | 500 MB, 2 projetos, 50 mil MAU | Pro US$ 25/mês (8 GB, backup, sem pausa) |
| Render Static | 100 GB de banda | US$ 7/mês |
| Render Web (WhatsApp) | 750 h/mês (dorme) | US$ 7/mês sempre ligado |
| Domínio `.org.br` | — | ~R$ 40/ano |
| WhatsApp por QR | sempre | R$ 0 (número secundário) |
| WhatsApp Cloud API | 1.000 msg de serviço/mês | utility R$ 0,035 |

Uma igreja de 150 voluntários fica em **R$ 0/mês**.

---

## 7. Backup e LGPD

```bash
pg_dump "$DATABASE_URL" -Fc -f mepb-$(date +%F).dump
```

- O plano Free do Supabase **não faz backup automático** — agende o dump (cron ou GitHub Action) e guarde
  fora do repositório. O app também exporta backup JSON/CSV em **Configurações → Dados**.
- **LGPD:** consentimento em `term_acceptances`, exclusão a pedido apaga `volunteers` em cascata, e o
  `message_log` registra o que foi enviado por WhatsApp.

---

## 8. Checklist

- [ ] `supabase-setup.sql` rodado sem erro
- [ ] usuário do Vinícius criado no Auth (Auto Confirm)
- [ ] `primeiro-acesso.sql` rodado → papel `master` confirmado
- [ ] site no Render com `VITE_SUPABASE_*` (sem variáveis = demo)
- [ ] login real funcionando (e senha já trocada)
- [ ] foto de perfil subindo para o bucket `avatars`
- [ ] serviço de WhatsApp no Render com `/health` verde
- [ ] QR lido em Configurações → Integrações e mensagem de teste recebida
- [ ] primeiro voluntário cadastrado, aprovado e logando
- [ ] backup agendado e testado
