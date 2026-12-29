# Banco de dados e hospedagem — o que é, onde subir e quanto custa

> **Resposta curta:** o **modelo do banco já está pronto** (`db/schema.sql` + `db/seed.sql`), com Postgres,
> RLS por igreja, 4 níveis de acesso e 30 tabelas. O que falta é **apontar o app para ele** — hoje os dados
> vivem no navegador (local-first). O caminho recomendado é **Supabase (São Paulo) + Vercel**, ambos no plano
> gratuito, e o envio de WhatsApp pode começar **sem custo** no modo link.

---

## 1. Onde estamos

| Camada | Hoje | Arquivo |
| --- | --- | --- |
| Modelo de dados | ✅ pronto, 31 tabelas + índices + views + RPC | `db/schema.sql` |
| Dados iniciais da MEPB | ✅ pronto e idempotente | `db/seed.sql` |
| RLS / permissões no banco | ✅ pronto (`master`, `admin`, `leader`, `volunteer`) | `db/schema.sql` |
| Persistência usada pelo app | ⚠️ `localStorage` (`mepb.db.v5`) | `frontend/src/lib/store.tsx` |
| Login | ⚠️ demo (4 contas, senha `mepb2027`) | `frontend/src/pages/Auth.tsx` |
| WhatsApp | ✅ modo **link** (gratuito) · ⏳ modo Cloud pronto para deploy | `frontend/src/lib/whatsapp.ts`, `supabase/functions/*` |

Ou seja: **o banco está desenhado e populado, mas o app ainda não conversa com ele.** A seção 5 explica a
migração em etapas, sem parar o uso do app.

---

## 2. Onde subir — comparação honesta

| Serviço | Plano gratuito (2026) | Bom | Ruim | Veredito |
| --- | --- | --- | --- | --- |
| **Supabase** | 500 MB de banco, 2 projetos, 5 GB de egress, Auth, Storage 1 GB, 50 mil usuários/mês; projeto **pausa após 7 dias sem uso**; **sem backup automático** | Postgres real + login + storage + Edge Functions no mesmo lugar; região **São Paulo** (`sa-east-1`); RLS que o schema já usa | pausa por inatividade; backup é por sua conta | **Recomendado** |
| **Neon** | Postgres serverless, 1 projeto, ~0,5 GB, scale-to-zero | melhor Postgres puro gratuito, branch por PR | não tem login/storage: precisa Clerk/Auth.js | bom plano B |
| **Railway / Render** | crédito ou instância que dorme | simples de subir, roda Postgres + API juntos | dorme, cold start de 30 s+, limites apertados | ok para a API de WhatsApp |
| **PocketBase** (Fly.io) | 3 VMs pequenas | arquivo único com banco + login + uploads | SQLite, sem SQL relacional avançado | só se quiser zero dependência |
| **Firebase** | generoso | login fácil, tempo real | perde o SQL relacional deste modelo | não recomendo |
| **Turso / SQLite na borda** | 9 GB | leitura rápida barata | relatórios relacionais e RLS sofrem | não recomendo |

**Decisão sugerida:** Supabase para banco + login + storage, Vercel para o site. Custo inicial **R$ 0**.
Quando a igreja passar de ~200 pessoas ativas ou o projeto começar a pausar com frequência, o Pro do
Supabase (US$ 25/mês) resolve pausa e backup.

Por que não “só um Postgres”: o app precisa de login, recuperação de senha, upload de foto e regras por
igreja. No Supabase isso vem pronto e continua sendo Postgres — dá para sair depois com `pg_dump`.

---

## 3. Passo a passo — Supabase (15 minutos)

1. <https://supabase.com> → **New project**
   - **Region:** South America (São Paulo)
   - guarde a senha do banco e o `Project ref`
2. **SQL Editor → New query** → cole [`db/schema.sql`](../db/schema.sql) → **Run**.
3. Repita com [`db/seed.sql`](../db/seed.sql) → cria igreja, 6 ministérios, 22 funções, 5 modelos de culto e
   os cultos dos próximos 14 dias.
4. **Authentication → Providers → Email:** ligue; desligue “Confirm email” no começo (a liderança aprova).
   Em **URL Configuration**, adicione `http://localhost:5173` e o domínio final.
5. **Project Settings → API:** copie `Project URL` e `anon public key` para `frontend/.env.local`.
6. Crie o primeiro ADM Master:
   - **Authentication → Users → Add user** (e-mail + senha do pastor);
   - no SQL Editor:

   ```sql
   -- pegue os ids
   select id, name from churches where slug = 'mepb';
   select id, email from auth.users order by created_at desc limit 5;

   insert into volunteers (church_id, user_id, name, email, status)
   values ('<igreja>', '<user>', 'Pr. Josué Almeida', 'pastor@mepb.org.br', 'active');

   insert into memberships (church_id, user_id, volunteer_id, role)
   values ('<igreja>', '<user>', '<volunteer>', 'master');
   ```
7. **Storage:** bucket `avatars` (leitura pública, upload autenticado).
8. **Settings → API → Exposed schemas:** só `public`.

### Segurança

- A chave `anon` pode ir no frontend — quem protege é a **RLS** (já ligada em todas as tabelas).
- **Nunca** coloque a `service_role` no frontend; ela só existe dentro das Edge Functions.
- `request_access()` é a única porta anônima (formulário e “solicitar acesso”). Para spam, ative captcha
  (Turnstile) no Auth.
- Dados de menores (infantil): só o essencial e com consentimento do responsável em `term_acceptances`.

---

## 4. Frontend na Vercel

1. <https://vercel.com> → **Add New → Project** → importe o repositório.
2. **Root Directory:** `frontend` · Framework **Vite** · Build `npm run build` · Output `dist`.
3. **Environment Variables** (as mesmas do `.env.local`):

   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   VITE_WHATSAPP_MODE=link
   VITE_CHURCH_WHATSAPP=5581...
   ```
4. Deploy → **Settings → Domains** para apontar `voluntarios.mepb.org.br`.
5. Se rota direta der 404, crie `frontend/vercel.json`:

   ```json
   { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
   ```

O workflow `.github/workflows/deploy.yml` continua publicando no GitHub Pages como alternativa gratuita.

---

## 5. Migrar do navegador para o Postgres (sem quebrar nada)

Hoje o app é **local-first**: cada dispositivo tem seu `mepb.db.v5`. A migração pode ser gradual.

| Etapa | O que fazer | Resultado |
| --- | --- | --- |
| 1 | `schema.sql` + `seed.sql` no Supabase | banco criado, ainda sem uso |
| 2 | Ligar **Supabase Auth** e trocar o `login()` por `supabase.auth.signInWithPassword` | login real, papéis vindos de `memberships` |
| 3 | Trocar leituras do `store.tsx` por `supabase.from('...').select()` (os nomes das tabelas já batem com o app) | dados centralizados |
| 4 | Escritas por RPC/funções (`request_access`, aprovar acesso, gerar escala) | consistência para todos |
| 5 | Exportar o que já existe no navegador (Configurações → Dados → **Backup JSON**) e importar com um script | histórico preservado |
| 6 | Desligar o `localStorage` como fonte de verdade, mantendo só cache | app multiusuário de verdade |

Enquanto as etapas 2–4 não acontecem, **exporte o JSON de vez em quando** — é o backup do que a equipe já
cadastrou.

---

## 6. Custos realistas

| Item | Grátis até | Depois |
| --- | --- | --- |
| Supabase Free | 500 MB, 2 projetos, 50 mil MAU | Pro US$ 25/mês (8 GB, backup 7 dias, nunca pausa) |
| Vercel Hobby | 100 GB de banda/mês | Pro US$ 20/mês |
| Domínio `.org.br` | — | ~R$ 40/ano (registro.br) |
| WhatsApp link (`wa.me`) | sempre | R$ 0 |
| WhatsApp Cloud API | 1.000 mensagens de serviço/número/mês | utility R$ 0,035 · marketing R$ 0,3217 (ver `docs/whatsapp.md`) |
| Backup externo | — | R$ 0 (GitHub Actions + `pg_dump`) |

Uma igreja de 150 voluntários fica confortavelmente em **R$ 0/mês** no modo link.

---

## 7. Backup, LGPD e operação

```bash
# dump completo (restaura com pg_restore)
pg_dump "$DATABASE_URL" -Fc -f mepb-$(date +%F).dump
```

- Agende o dump (cron local ou GitHub Action) e guarde **fora do repositório**. O plano Free do Supabase
  não faz backup automático.
- **LGPD:** consentimento em `term_acceptances`; exclusão a pedido apaga `volunteers` em cascata (escalas,
  humor, consentimentos); registre o pedido antes, se precisar de trilha.
- **Domínio/e-mail:** use o e-mail da igreja no SMTP do Supabase para convites não caírem em spam.
- **Limites mudam:** confira as páginas oficiais de preços antes de prometer algo à liderança.

---

## 8. Checklist de subida

- [ ] projeto Supabase criado em São Paulo
- [ ] `schema.sql` rodado sem erro
- [ ] `seed.sql` rodado (ministérios, funções, modelos de culto)
- [ ] usuário do pastor criado + `memberships.role = 'master'`
- [ ] `frontend/.env.local` com URL e chave `anon`
- [ ] número oficial em `churches.whatsapp_number` e em Configurações → WhatsApp
- [ ] deploy da Vercel verde e domínio apontado
- [ ] login testado com os 4 níveis (master, ADM, líder, voluntário)
- [ ] pedido de acesso aprovado ponta a ponta
- [ ] backup agendado e **testado** (restaurar em um projeto de teste)
