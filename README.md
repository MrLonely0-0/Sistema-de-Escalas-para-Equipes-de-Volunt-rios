# MEPB · Voluntários — Gestão de escalas e cuidado com quem serve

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

A tela inicial é uma **landing page institucional da MEPB** (hero, recursos, louvor, cuidado, implantação, FAQ) e leva
ao app em `/login`.

No login há três perfis de demonstração — basta clicar para entrar:

| Perfil | Pessoa | O que enxerga |
| --- | --- | --- |
| Administrador | Ana Clara Ribeiro | Tudo: escalas, pessoas, relatórios, configurações |
| Líder de ministério | Mariana Prado | Escalas, pessoas e aprovações do ministério |
| Voluntário | Rebeca Menezes | Minha agenda, disponibilidade, trocas, cuidado |

Os dados são **persistidos no navegador** (`localStorage`) com dados de demonstração da igreja (MEPB, Recife),
incluindo cultos passados, futuros, escalas, disponibilidade, trocas, repertório, humor e cadastros pendentes.
Em *Configurações → Dados* é possível restaurar a demonstração.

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
- **WhatsApp + push simulados** em publicações, lembretes de véspera e cobranças de disponibilidade.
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
- **Vitest + Testing Library + jsdom** (smoke tests de todas as rotas)
- Sem MUI: CSS próprio, tokens e componentes leves

```
frontend/
├── index.html
├── vite.config.ts
├── vitest.config.ts
└── src/
    ├── main.tsx / App.tsx          # rotas e providers
    ├── styles/                     # tokens, global, landing
    ├── lib/
    │   ├── types.ts                # modelo de domínio
    │   ├── seed.ts                 # igreja fictícia + geração de eventos
    │   ├── store.tsx               # estado global, ações e persistência
    │   ├── scheduler.ts            # motor de escala, ranking e saúde
    │   └── utils.ts                # datas, formatação, export CSV
    ├── components/
    │   ├── ui/                     # botões, cards, modais, gráficos...
    │   └── layout/AppShell.tsx     # sidebar, topbar, bottom nav
    └── pages/                      # 22 telas (landing, login, app)
```

### Rotas principais

| Rota | Tela |
| --- | --- |
| `/` | Landing page |
| `/login` | Login com perfis de demonstração |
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
| `/app/configuracoes` · `/app/notificacoes` · `/app/minha-agenda` | Configurações, central e agenda do voluntário |

---

## 🧪 Testes e build

```bash
cd frontend
npm run test      # smoke tests de renderização (24 rotas/cenários)
npm run build     # type-check + bundle de produção
npm run preview   # servir o build
```

---

## 🔌 Integração com o backend

O app está com a camada de dados desacoplada em `src/lib/store.tsx`:

- Toda leitura vem de um objeto `DB` tipado (`src/lib/types.ts`).
- Toda escrita passa por ações (`assign`, `approveVolunteer`, `setAvailability`, `generateSchedule`...).
- A persistência atual é `localStorage` (`voluntar.db.v3`).

Para conectar a API Django existente em `backend/`, basta substituir as ações por chamadas HTTP e o estado inicial por
um `fetch` — nenhuma tela precisa mudar. O modelo de domínio já reflete as entidades necessárias
(departamentos, funções, tags, times, voluntários, disponibilidade, templates, eventos, vagas, trocas, repertório,
formulário, termo e configurações).

O backend Django/DRF continua versionado em `backend/` e os guias de deploy (`DEPLOY.md`, `render.yaml`,
`docker-compose.yml`) seguem válidos para a API.

---

## 🚀 Deploy

- **GitHub Pages**: workflow em `.github/workflows/deploy.yml` (build com base `/Sistema-de-Escalas-para-Equipes-de-Volunt-rios/`,
  fallback SPA via `404.html`).
- **Vercel/Netlify/Render**: build `npm run build` em `frontend/`, publicar `frontend/dist` com fallback de SPA.
- **API**: `render.yaml` e `backend/Dockerfile` para o Django + Postgres.

---

## 🗺️ Próximos passos sugeridos

1. Trocar o `localStorage` pela API Django (auth JWT já implementada no backend).
2. WhatsApp Cloud API + Web Push reais no lugar das notificações simuladas.
3. Upload de foto e documentos dos voluntários.
4. Regras de permissão por ministério no backend.
5. Exportação em PDF nativo e integração com Holyrics.

---

Feito com cuidado para quem cuida de gente. 💜
