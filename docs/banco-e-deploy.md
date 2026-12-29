# Banco de dados e hospedagem — recomendações

> Resumo em uma linha: **frontend estático na Vercel** (ou GitHub Pages, que já está configurado) +
> **Postgres, Auth e Storage no Supabase** (free tier). Se um dia precisar de envio automático de WhatsApp
> ou relatórios pesados, sobe uma **API fina no Render/Fly** apontando para o mesmo banco.

---

## 1. O que subir e onde (recomendação)

| Peça | Onde | Free tier | Por quê |
| --- | --- | --- | --- |
| Site (React/Vite) | **Vercel** | sim, generoso | build automático do GitHub, preview por PR, HTTPS, domínio próprio |
| Site (alternativa) | **GitHub Pages** | sim | já existe workflow em `.github/workflows/deploy.yml` |
| Banco + login + arquivos | **Supabase** | 500 MB de banco, Auth e Storage inclusos | Postgres real, painel SQL, RLS, API REST/Realtime pronta |
| API (opcional, depois) | **Render** (free) ou **Fly.io** | sim (dorme / limite baixo) | envio de WhatsApp Cloud API, cron de lembretes, exportações |
| Arquivos/fotos | **Supabase Storage** | incluído | políticas por igreja, URLs assinadas |
| E-mail transacional | **Resend** ou **Brevo** | sim (limite diário) | convites e redefinição de senha fora do Supabase |
| Monitoramento | **Sentry** (free) | sim | erros do front e da API |

**Por que Supabase e não “só um banco”:** o app precisa de login, perfis, RLS e upload de foto. Se você pegar
só um Postgres (Neon, Turso, Aiven) sobra a você construir autenticação, recuperação de senha e storage.
O Supabase entrega tudo no mesmo projeto e continua sendo Postgres — dá para sair depois com um `pg_dump`.

Alternativas honestas:

- **PocketBase** (Fly.io / Render): um binário com banco + login + uploads. Ótimo e gratuito, porém SQLite e
  sem o ecossistema do Postgres. Bom se quiser algo 100% autocontido.
- **Neon** (Postgres serverless): melhor free tier de Postgres puro; use com **Clerk/Auth.js** para login.
- **Turso** (SQLite na borda): excelente leitura, ruim para relatórios relacionais. Não recomendo aqui.
- **Firebase**: resolve login e banco, mas você perde o SQL relacional que este modelo usa.

---

## 2. Passo a passo — Supabase (10 minutos)

1. Crie o projeto em <https://supabase.com> (região **São Paulo** para menor latência no Recife).
2. Abra **SQL Editor → New query**, cole o conteúdo de [`db/schema.sql`](../db/schema.sql) e clique **Run**.
   O script é idempotente (`if not exists`), pode rodar de novo.
3. **Authentication → Providers → Email**: ligue “Email provider”.
   - Use **“Confirm email” desligado** no começo (a liderança aprova o acesso de qualquer forma).
   - Em **URL Configuration**, coloque o domínio do site (`https://mepb.vercel.app`) e
     `http://localhost:5173` para desenvolvimento.
4. **Project Settings → API**: copie `Project URL` e `anon public key` para `frontend/.env.local`
   (veja `frontend/.env.example`).
5. **Storage**: crie um bucket `avatars` (público para leitura). Política sugerida: upload apenas para
   usuários autenticados da igreja.
6. Rode o primeiro acesso:

```sql
-- 1) a igreja
insert into churches (name, city, slug, whatsapp_number, whatsapp_signature)
values ('Igreja MEPB', 'Recife · PE', 'mepb', '5581999999999', 'Equipe MEPB · Voluntários')
returning id;

-- 2) crie o usuário admin em Authentication → Users → Add user (e-mail + senha)
-- 3) vincule o usuário à igreja como administrador
insert into memberships (church_id, user_id, role)
values ('<id-da-igreja>', '<id-do-usuario-auth>', 'admin');
```

7. Em **Settings → API → Exposed schemas**, mantenha apenas `public`.

### Segurança (leia antes de abrir para a igreja)

- A chave `anon` pode ficar no frontend: quem protege é a **RLS**. Nunca coloque a `service_role` no front.
- O schema já liga RLS em todas as tabelas e limita leitura/escrita por `memberships`.
- A função `request_access()` é a única porta anônima (formulário público e “solicitar acesso”).
  Se quiser proteção contra spam, ative **Turnstile/captcha** no Supabase Auth.
- Dados de menores (ministério infantil): guarde só o essencial e marque o consentimento do responsável
  em `term_acceptances`.

---

## 3. Passo a passo — frontend na Vercel

1. <https://vercel.com> → **Add New → Project** → importe este repositório.
2. **Root Directory:** `frontend` · **Framework:** Vite · **Build:** `npm run build` · **Output:** `dist`.
3. Em **Environment Variables**, adicione as mesmas chaves do `.env.local`
   (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_CHURCH_WHATSAPP`, `VITE_WHATSAPP_MODE`).
4. Deploy. Depois: **Settings → Domains** para apontar `voluntarios.mepb.org.br` (ou o domínio que a igreja tiver).
5. Crie `frontend/vercel.json` só se precisar de SPA fallback com rewrite (a Vercel já resolve rotas do Vite,
   mas se aparecer 404 em rota direta, adicione):

```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

### GitHub Pages (já configurado)

O workflow `.github/workflows/deploy.yml` publica em cada push na `main`. Para funcionar com rotas do React Router,
mantenha o `404.html` copiado no build (o workflow já faz isso) e ajuste `base` no `vite.config.ts` se o site
ficar em `usuario.github.io/repositorio/`.

---

## 4. Se/quando precisar de backend

Casos que pedem servidor: WhatsApp Cloud API, e-mail, relatórios agendados, importação de planilhas, push.

- **Render (free):** web service Node/Express, dorme após ~15 min de inatividade (primeiro acesso lento).
- **Fly.io:** pequena VM gratuita, melhor para uptime; exige `Dockerfile`.
- **Cloudflare Workers:** ótimo para o endpoint de WhatsApp (baixa latência, free tier diário).

Contrato mínimo da API (já previsto no schema):

```
POST /api/whatsapp/send   { churchId, volunteerId, phone, body }   → grava em message_log
POST /api/whatsapp/webhook                                        → status delivered/read
POST /api/reminders       (cron 1x/dia)                           → lembretes 24h antes
GET  /api/reports/export?month=YYYY-MM                            → CSV
```

Enquanto essa API não existir, **o modo link (wa.me) cobre 100% dos avisos manuais sem custo**
— veja [`docs/whatsapp.md`](./whatsapp.md).

---

## 5. Backup, LGPD e operação

- **Backup semanal:** `pg_dump "$DATABASE_URL" -Fc -f mepb-$(date +%F).dump` (cron local ou GitHub Action).
- **Exportar dados** em CSV pelo próprio app (Configurações → Dados) serve como backup “de leitura”.
- **Exclusão a pedido do titular:** apagar `volunteers` em cascata remove escalas, humor e consentimentos.
  Registre o pedido em `message_log`/`term_acceptances` antes, se precisar de trilha de auditoria.
- **Domínio e e-mail oficiais:** use o e-mail da igreja no Supabase (SMTP próprio) para os convites não
  caírem em spam.
- **Limites do free tier mudam** — confira as páginas oficiais de preços antes de prometer algo à liderança.

---

## 6. Checklist de subida

- [ ] `db/schema.sql` rodado sem erro no SQL Editor
- [ ] igreja + membership admin criados
- [ ] `frontend/.env.local` com URL/chave do Supabase
- [ ] número oficial em `churches.whatsapp_number` e em Configurações → WhatsApp
- [ ] deploy da Vercel verde e domínio apontado
- [ ] login real testado (admin, líder e voluntário)
- [ ] pedido de acesso aprovado ponta a ponta
- [ ] backup agendado e testado (restaurar em um projeto de teste)
