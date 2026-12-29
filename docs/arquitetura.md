# Arquitetura

## Visão geral

```
┌──────────────────────────────┐        ┌──────────────────────────────┐
│  Frontend (React 18 + Vite)  │        │  Supabase (quando ligado)    │
│  · 22 telas do app           │  REST  │  · Postgres + RLS            │
│  · tela de acesso (login)    │◄──────►│  · Auth (e-mail/senha)       │
│  · store local-first         │        │  · Storage (fotos)           │
│  · WhatsApp por link (wa.me) │        └──────────────────────────────┘
└──────────────────────────────┘
        │
        └──► wa.me (gratuito, abre o WhatsApp do aparelho)
```

Hoje o app é **local-first**: os dados vivem no `localStorage` do navegador, com um seed rico de demonstração
(6 ministérios, ~20 voluntários, cultos passados e futuros, escalas, trocas, repertório, humor).
A migração para o Supabase é incremental — o formato do banco em [`db/schema.sql`](../db/schema.sql) já
espelha o modelo do código.

## Decisões de projeto

| Decisão | Por quê |
| --- | --- |
| Sem backend no MVP | a igreja precisa rodar hoje, sem servidor e sem custo; o modo link do WhatsApp já resolve os avisos |
| `localStorage` com chave versionada (`mepb.db.v4`) | migração automática das chaves antigas (`voluntar.*`) sem perder dados |
| Tema claro/escuro por token CSS | `data-theme` no `<html>`, sem re-render de componentes |
| Paleta MEPB em tokens | qualquer ajuste de marca é feito em `src/styles/tokens.css` |
| Sem biblioteca de UI externa | bundle leve para Android antigo; componentes próprios em `src/components/ui` |
| Senhas em texto no demo | é um protótipo local; com Supabase Auth as senhas saem do front (nunca replicar em produção) |

## Estrutura de pastas

```
db/
  schema.sql              # esquema PostgreSQL (multi-igreja, RLS, views, RPC)
docs/
  arquitetura.md          # este arquivo
  banco-e-deploy.md       # onde hospedar (Supabase + Vercel) e passo a passo
  whatsapp.md             # wa.me x Cloud API x Baileys
frontend/
  src/
    assets/               # logo e selo da MEPB
    components/
      layout/AppShell.tsx # sidebar, topbar, busca, tema, bottom nav
      ui/                 # botões, cards, modais, tabelas, gráficos SVG
      WhatsAppSheet.tsx   # bandeja de envio de mensagens
    lib/
      types.ts            # modelo de domínio + acessos
      store.tsx           # estado global, persistência, regras de negócio
      seed.ts             # dados de demonstração da igreja
      theme.tsx           # claro / escuro / sistema
      whatsapp.ts         # links, normalização e textos das mensagens
      scheduler.ts        # motor de escala automática
      utils.ts            # datas, formatação, helpers
    pages/                # 22 telas (Auth + app)
    styles/               # tokens, global, auth
  public/                 # favicons e og-image
```

## Fluxos principais

**Entrar:** `Auth` → `loginWithPassword` (valida contra `db.users`) → sessão em `mepb.session.v1` → `/app`.

**Criar conta:** `Auth` (aba Criar conta) → `requestAccess` → registro em `accessRequests` + notificação →
líder/admin aprova em *Configurações → Acessos* → cria voluntário + conta com senha temporária → envio por WhatsApp.

**Solicitar acesso:** mesma fila, sem senha, para quem já serve na igreja.

**Esqueci minha senha:** `requestPasswordReset` gera protocolo (`RST-####`) → aparece em *Configurações → Acessos*
→ liderança gera a senha temporária e entrega por WhatsApp.

**Escala:** template → evento → motor `scheduler.ts` (aptidão, disponibilidade, conflito de horário, equilíbrio)
→ publicar → avisar equipe pelo WhatsApp.

## Migração para o Supabase (quando decidir)

1. rodar `db/schema.sql` e criar igreja + membership admin;
2. trocar `loadDB/update` do `store.tsx` por chamadas ao cliente Supabase (as tabelas já têm os mesmos campos);
3. mover `users` para `auth.users` + `memberships` (remover senhas do front);
4. mover `accessRequests` → `access_requests`, `passwordResets` → `password_reset_requests`;
5. manter `whatsapp.ts` — só muda o `mode` para `cloud` e o endpoint passa a ser a API.

## Legado

## Banco e WhatsApp

- O modelo definitivo está em [`db/schema.sql`](../db/schema.sql) (31 tabelas, RLS, views, RPC) e os dados
  iniciais em [`db/seed.sql`](../db/seed.sql). O app ainda é **local-first**; a migração está descrita em
  [`banco-e-deploy.md`](./banco-e-deploy.md).
- As Edge Functions de WhatsApp (`whatsapp-send`, `whatsapp-webhook`, `reminders`) vivem em
  [`supabase/functions/`](../supabase/functions/) e mantêm o token da Meta fora do frontend.
- Exportação: **Configurações → Dados** gera backup JSON e CSV sem depender de servidor.

---

A pasta `backend/` tem o esqueleto de uma API Django de uma versão anterior do projeto. **Não é usada** pela
build atual (o frontend não faz chamadas a ela) e está mantida apenas como referência histórica; pode ser
removida quando a API nova (Supabase/Worker) entrar no ar.
