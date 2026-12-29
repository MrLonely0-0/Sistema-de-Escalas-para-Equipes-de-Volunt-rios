# MEPB · Voluntários — Gestão de escalas e cuidado com quem serve

> 🚀 **Subindo do zero?** Use o passo a passo [docs/passo-a-passo-render-supabase.md](docs/passo-a-passo-render-supabase.md) e os SQL prontos em [db/para-colar/](db/para-colar/).


> Mais que escalas, cuidado com pessoas.

Redesign completo do **Sistema de Escalas para Equipes de Voluntários**, reconstruído do zero para a
**Missão Evangélica Pentecostal do Brasil (MEPB)**, usando a experiência do [Voluts](https://voluts.com.br/) como
referência de estrutura: interface leve, mobile-first e na identidade visual da igreja, com todos os módulos de gestão
de voluntariado — departamentos, triagem, templates de culto, escala automática, trocas inteligentes, check-in por
QR Code, repertório integrado, gamificação e cuidado pastoral.

> Instagram da igreja: [@igrejamepb](https://www.instagram.com/igrejamepb/)

---

## 🔗 Como acessar

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
```

A tela inicial é **login/cadastro** (`/`), com:

- **Entrar** por e-mail e senha (contas reais criadas pela liderança);
- **Criar conta** — o cadastro cai na fila de aprovação da liderança;
- **Solicitar acesso** — para quem já serve na igreja e ainda não tem login;
- **Esqueci minha senha** — abre um pedido com protocolo, resolvido em *Configurações → Acessos*;
- três **perfis de demonstração** para navegar sem cadastro.

| Perfil | Pessoa | E-mail / senha | O que enxerga |
| --- | --- | --- | --- |
| Administrador | Ana Clara Ribeiro | `ana.clara@mepb.org.br` · `mepb2027` | Tudo: escalas, pessoas, relatórios, configurações |
| Líder de ministério | Mariana Prado | `mariana.prado@mepb.org.br` · `mepb2027` | Escalas, pessoas e aprovações do ministério |
| Voluntário | Rebeca Menezes | `rebeca.menezes@mepb.org.br` · `mepb2027` | Minha agenda, disponibilidade, trocas, cuidado |

Os dados são **persistidos no navegador** (`localStorage`, chave `mepb.db.v4`) com dados de demonstração da igreja
(MEPB, Recife), incluindo cultos passados, futuros, escalas, disponibilidade, trocas, repertório, humor, cadastros
pendentes e pedidos de senha. Em *Configurações → Dados* é possível restaurar a demonstração.

### Aparência e dispositivos

- **Modo escuro** (claro / escuro / sistema) no topo do app e na tela de acesso, salvo por dispositivo.
- **Responsivo de 320px a monitores ultrawide**: bottom nav no celular, sidebar no desktop, tabelas com rolagem
  horizontal, alvos de toque ≥ 40px, inputs em 16px (sem zoom automático no iOS).
- **Pensado para aparelho modesto**: sem bibliotecas de UI pesadas, blur e sombras desligados em telas pequenas,
  respeito a `prefers-reduced-motion`.

---

## ✨ Módulos implementados

### 1. Estrutura organizacional
- **Multidepartamentos**: Louvor, Mídia, Recepção, Sonoplastia, Infantil e Intercessão, cada um com líderes e equipe.
- **Funções e subfunções** com cor, descritivo, requisitos e contagem de pessoas aptas.
- **Descritivo de função**: horário de chegada, vestimenta, equipamentos — exibido ao voluntário.
- **Times fechados** (Banda A, Recepção 1...) para escalar em bloco.
- **Tags** agrupadas em disponibilidade, perfil, logística e cuidado.

### 2. Captação e gestão de pessoas
- **Formulário público personalizável** (`/cadastro`) com link, QR Code, cor de destaque e construtor de campos.
- **Fila de triagem**: aprovar liberando apenas as funções validadas; arquivar; conversar.
- **Termo de voluntariado digital** + consentimento LGPD com data e hora por pessoa.
- **Aniversariantes** do dia e do mês, com ação de envio de parabéns.

### 3. Eventos e templates
- **Templates de culto** com dia da semana, horário, vagas por função e recorrência.
- **Eventos recorrentes e especiais**, calendário mensal e lista com cobertura de vagas.
- **Ordem de culto / roteiro** minuto a minuto com responsáveis e duração.
- **Repertório por evento** com tom, BPM, links e modo estante.

### 4. Escalas inteligentes
- **Coleta de disponibilidade** por mês com calendário, períodos e observações.
- **Motor de escala automática** em 1 clique, que respeita:
  1. disponibilidade declarada;
  2. aptidão técnica por função;
  3. bloqueio de conflito de horário entre ministérios;
  4. equilíbrio de carga (com slider de intensidade).
- **Grade mensal** por função ou por pessoa, com atribuição manual, score de candidatos e motivos.
- **Exportação** em CSV, impressão/PDF.
- **Trocas inteligentes**: candidatos filtrados por função aprovada e disponibilidade, aceite e aprovação do líder.

### 5. Comunicação e presença
- **WhatsApp funcionando de graça**: o app monta a mensagem (escala, cobrança de disponibilidade, aprovação,
  senha temporária) e abre o WhatsApp com o texto pronto via `wa.me` — sem servidor, sem custo e sem risco de
  bloqueio do número. Detalhes e caminho para a Cloud API em [`docs/whatsapp.md`](docs/whatsapp.md).
- **Check-in por QR Code** gerado por evento, com status presente/ausente e resumo.
- Central de **notificações** com automações configuráveis.

### 6. Louvor
- Repertório por culto, banco de músicas, tons oficiais, BPM, links Spotify/Deezer e Cifra Club.
- Modo estante com cifra em fonte grande.

### 7. Engajamento, cuidado e BI
- **Gamificação** com pontos, medalhas, pódio e ranking por ministério.
- **Felicitômetro** com registro de humor, histórico e alertas de cuidado para a liderança.
- **Relatórios de saúde da escala**: cobertura, absenteísmo, trocas, vagas descobertas, sobrecarga e ociosidade.

---

## 🎨 Design system

- **Paleta oficial da MEPB**: verde-petróleo `#042120` e `#0a4e50` (primárias), `#349194` e `#81b4b1` (selo e apoios),
  areia `#e3dac5`, vinho `#51181e` (acento) e `#f2f2f2`. Página em `#f4f2ed`, linhas em `#e7e3d9`. Tons pastéis
  derivados da própria paleta para chips, ícones e gráficos.
- **Tipografia**: Plus Jakarta Sans (títulos), Inter (texto) e **Lora** (títulos editoriais em serifa), com fallback de
  sistema.
- **Marca**: selo e logotipo oficiais da MEPB em `frontend/src/assets` e `frontend/public` (favicon, apple-touch-icon e
  imagem de compartilhamento).
- **Componentes**: cards arredondados (24px), botões pill, sombras suaves, modais/drawers, tabs, tabelas densas,
  gráficos SVG próprios (linha, barras, donut, ranking) — sem dependências pesadas de UI.
- **Responsivo**: sidebar fixa no desktop, drawer + bottom navigation no mobile, tabelas com scroll horizontal e
  impressão limpa.
- Tokens em `frontend/src/styles/tokens.css`; componentes base em `frontend/src/components/ui`.

---

## 🧱 Stack e estrutura

- **React 18 + TypeScript + Vite 5**
- **React Router 6** (rotas protegidas)
- **lucide-react** (ícones) e **qrcode** (QR Code de check-in)
- **Vitest + Testing Library + jsdom** (smoke tests de todas as rotas + fluxos de acesso)
- Sem MUI: CSS próprio, tokens e componentes leves

```
frontend/
├── index.html
├── vite.config.ts
├── vitest.config.ts
└── src/
    ├── main.tsx / App.tsx          # rotas e providers
    ├── styles/                     # tokens (claro/escuro), global, auth
    ├── lib/
    │   ├── types.ts                # modelo de domínio + acessos
    │   ├── seed.ts                 # igreja de demonstração + eventos
    │   ├── store.tsx               # estado global, ações e persistência
    │   ├── theme.tsx               # claro / escuro / sistema
    │   ├── whatsapp.ts             # links, normalização e mensagens
    │   ├── scheduler.ts            # motor de escala, ranking e saúde
    │   └── utils.ts                # datas, formatação, export CSV
    ├── components/
    │   ├── ui/                     # botões, cards, modais, gráficos...
    │   ├── WhatsAppSheet.tsx       # bandeja de envio de mensagens
    │   └── layout/AppShell.tsx     # sidebar, topbar, bottom nav
    └── pages/                      # 22 telas (Auth + app)

db/          # supabase-setup.sql, primeiro-acesso.sql, schema.sql, seed.sql
whatsapp/    # serviço Node: WhatsApp Web por QR Code + lembretes automáticos
supabase/    # Edge Functions: whatsapp-send, whatsapp-webhook, reminders
docs/        # banco-e-deploy · whatsapp · arquitetura
```

### Rotas principais

| Rota | Tela |
| --- | --- |
| `/` · `/login` | Login, criar conta, solicitar acesso e esqueci minha senha |
| `/cadastro` | Formulário público de cadastro |
| `/app` | Dashboard (líder) ou início (voluntário) |
| `/app/escalas` | Grade mensal + escala automática |
| `/app/eventos` · `/app/eventos/:id` | Agenda e detalhe (escalação, roteiro, repertório, check-in) |
| `/app/disponibilidade` | Coleta de disponibilidade |
| `/app/trocas` | Trocas inteligentes |
| `/app/voluntarios` · `/app/voluntarios/:id` | Pessoas e perfil 360º |
| `/app/triagem` · `/app/formulario` | Triagem e construtor do formulário |
| `/app/departamentos` · `/app/modelos` · `/app/equipes` | Estrutura, templates, times e tags |
| `/app/repertorio` | Louvor: repertório e cifras |
| `/app/engajamento` · `/app/cuidado` | Gamificação e felicitômetro |
| `/app/relatorios` · `/app/aniversariantes` | BI e relacionamento |
| `/app/configuracoes` | Igreja, automações, **Acessos** (solicitações e senhas), termo/LGPD, conta e dados |
| `/app/notificacoes` · `/app/minha-agenda` | Central de notificações e agenda do voluntário |

---

## 🧪 Testes e build

```bash
cd frontend
npm run test      # 24 rotas + 5 fluxos de acesso (login, cadastro, senha, tema)
npm run build     # type-check + bundle de produção
npm run preview   # servir o build
```

O CI (`.github/workflows/deploy.yml`) roda o build a cada push na `main`.

---

## 🗄️ Banco de dados

**Modelo pronto e app conectável.** O arquivo para colar no Supabase é
[`db/supabase-setup.sql`](db/supabase-setup.sql) (schema + seed) e o primeiro acesso do ADM Master está em
[`db/primeiro-acesso.sql`](db/primeiro-acesso.sql). O esquema completo fica em
[`db/schema.sql`](db/schema.sql) e os dados iniciais em [`db/seed.sql`](db/seed.sql):

- 31 tabelas multi-igreja (`churches` como raiz), chaves uuid, triggers de `updated_at`;
- 4 níveis de acesso (`master`, `admin`, `leader`, `volunteer`) com funções `is_church_member()`,
  `is_church_manager()`, `is_church_admin()` e `led_departments()`;
- **RLS** ligada em todas as tabelas, RPC `request_access()` para quem ainda não tem login;
- views `v_event_coverage` e `v_volunteer_load`; `message_log` para auditar o WhatsApp;
- seed com 6 ministérios, 22 funções, 5 modelos de culto e os cultos dos próximos 14 dias;
- bucket `avatars` (fotos de perfil) e RPCs `approve_access`, `bootstrap_state`, `save_state`;
- `church_state`: estado do app em JSONB versionado, com Realtime e edição simultânea protegida.

Validado com o parser real do PostgreSQL (`pglast`). **Sem** as variáveis `VITE_SUPABASE_*` o app roda em
modo demonstração (localStorage); **com** elas, o login é o Supabase Auth e os dados são compartilhados.
Roteiro completo em [`docs/banco-e-deploy.md`](docs/banco-e-deploy.md).

### Onde hospedar (recomendação)

| Peça | Serviço | Custo |
| --- | --- | --- |
| Site | **Vercel** (ou GitHub Pages já configurado) | grátis |
| Banco + Auth + Storage | **Supabase — São Paulo** | grátis (500 MB, 2 projetos; pausa após 7 dias sem uso) |
| WhatsApp automático | **Supabase Edge Functions** (código em `supabase/functions/`) | grátis até 500 mil chamadas/mês |
| Alternativa de banco | **Neon** (Postgres serverless) + Clerk | grátis com limites |

Passo a passo completo, custos e backup em [`docs/banco-e-deploy.md`](docs/banco-e-deploy.md);
no navegador, **Configurações → Dados** exporta backup JSON e CSV.

---

## 🔌 Camada de dados e migração

- Toda leitura vem de um objeto `DB` tipado (`src/lib/types.ts`); toda escrita passa por ações do `store.tsx`.
- Hoje a persistência é `localStorage` (`mepb.db.v4`), com migração automática das chaves antigas.
- **Configurações → Dados** baixa um backup completo em JSON e planilhas CSV (pessoas e escalas).
- O banco em `db/schema.sql` espelha o mesmo modelo: trocar o store por chamadas ao Supabase não muda nenhuma tela.
- `docs/arquitetura.md` traz o mapa da migração e a nota sobre o `backend/` legado (não usado pela build atual).

---

## 📲 WhatsApp

Três caminhos, escolhidos em **Configurações**:

| Modo | Custo | Como funciona |
| --- | --- | --- |
| **link** (`wa.me`) — padrão | R$ 0 | abre o WhatsApp com a mensagem pronta; a liderança aperta enviar |
| **WhatsApp Web (QR Code)** | R$ 0 | em **Integrações → WhatsApp** o ADM Master lê o QR e o app envia sozinho: 1 dia antes, no dia e avisos de cancelamento |
| **cloud** (API oficial) | ≈ R$ 0,035 por lembrete entregue | Edge Functions em `supabase/functions/` disparam e registram em `message_log` |

O serviço do QR Code está em [`whatsapp/`](whatsapp/README.md) (Node + Baileys, sessão persistida no Supabase,
deduplicação em `message_log`, deploy pronto no Render). A Cloud API continua disponível em
[`supabase/`](supabase/README.md). Tarifas, riscos e checklist em [`docs/whatsapp.md`](docs/whatsapp.md).

> O modo QR é gratuito, mas não é a API oficial da Meta: use um **número secundário** da igreja.

---

## 🚀 Deploy

- **Render** (recomendado pelo time): Static Site com root `frontend`, build `npm run build`, output `dist`, rewrites `/* → /index.html` e as variáveis de `frontend/.env.example`. O serviço de WhatsApp usa o blueprint `whatsapp/render.yaml`.
- **Vercel**: root `frontend`, build `npm run build`, output `dist`, mesmas variáveis.
- **GitHub Pages**: workflow em `.github/workflows/deploy.yml` (fallback SPA via `404.html`).
- **Netlify/Render**: build `npm run build` em `frontend/`, publicar `frontend/dist` com rewrite de SPA.

---

## 🗺️ Próximos passos sugeridos

1. Ligar o Supabase (Auth + Postgres) seguindo `docs/banco-e-deploy.md` — schema e seed já prontos.
2. WhatsApp Cloud API quando o volume de avisos passar do que o modo link resolve (`docs/whatsapp.md`,
   funções prontas em `supabase/functions/`).
3. Upload de foto dos voluntários no Storage.
4. Push real (Web Push / FCM) no lugar das notificações internas.
5. Exportação em PDF nativo e integração com Holyrics.

---

Feito com cuidado para quem cuida de gente.
