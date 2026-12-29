# Banco de dados — MEPB · Voluntários

> 📋 Quer só copiar e colar? A pasta [`para-colar/`](para-colar/) tem os arquivos numerados
> (`01-supabase-setup.sql`, `02-primeiro-acesso.sql`) e um `LEIA-ME.md`. Gerada por `bash db/build-supabase-setup.sh`.


Dois arquivos e nada mais:

| Arquivo | O que faz |
| --- | --- |
| [`supabase-setup.sql`](./supabase-setup.sql) | **o arquivo para colar no Supabase**: schema + seed juntos (gerado por `build-supabase-setup.sh`) |
| [`primeiro-acesso.sql`](./primeiro-acesso.sql) | cria o **ADM Master** (Vinícius Emanuel) depois que o usuário existe no Auth |
| [`schema.sql`](./schema.sql) | cria tudo: 31 tabelas, índices, RLS, funções, views, RPCs e o bucket `avatars` |
| [`seed.sql`](./seed.sql) | popula a igreja MEPB: 6 ministérios, 22 funções, 10 tags, 5 modelos de culto com vagas e os eventos dos próximos 14 dias |

> **Estado atual:** o app roda **local-first** (os dados ficam no navegador). O esquema abaixo é o destino
> definitivo — os passos de conexão estão em [`docs/banco-e-deploy.md`](../docs/banco-e-deploy.md).

---

## Rodar em 3 minutos

### a) Supabase (recomendado)

1. <https://supabase.com> → **New project** → região **South America (São Paulo)** → defina a senha do banco.
2. **SQL Editor → New query** → cole **`supabase-setup.sql`** inteiro → **Run**.
3. **Authentication → Users → Add user**: `ve445360@gmail.com` com a senha que você escolher, marcando
   **Auto Confirm User**.
4. **SQL Editor** → cole **`primeiro-acesso.sql`** → **Run** (cria o ADM Master Vinícius Emanuel).
5. Pronto: em **Table Editor** você vê `churches`, `departments`, `event_templates`, `church_state`.

> O app grava o estado de trabalho em `church_state` (JSONB versionado). As tabelas normalizadas continuam
> existindo para relatórios e para a migração definitiva — veja `docs/banco-e-deploy.md`.

### b) Postgres local (Docker) — um comando

```bash
docker compose -f db/docker-compose.yml up -d
psql "postgres://mepb:mepb@localhost:5433/mepb" -c 'select name from departments order by 1;'
```

O [`docker-compose.yml`](./docker-compose.yml) já roda `auth-stub.sql` (schema `auth` do Supabase),
`schema.sql` e `seed.sql` na primeira subida. Porta **5433** para não conflitar com o compose do Django legado.

Sem Docker:

```bash
psql "$DATABASE_URL" -f db/auth-stub.sql   # só em Postgres puro, não no Supabase
psql "$DATABASE_URL" -f db/schema.sql
psql "$DATABASE_URL" -f db/seed.sql
```

Em Postgres puro a RLS não protege nada (sem JWT), então use essa instância só para desenvolvimento.

### c) Neon / Railway / Render Postgres

Mesma sequência: crie o banco, rode o stub de `auth.uid()` acima, depois `schema.sql` e `seed.sql`.
Sem Supabase você também precisa resolver login (Clerk, Auth.js) e storage de fotos.

---

## O que o seed cria

| Item | Conteúdo |
| --- | --- |
| Igreja | `Igreja MEPB` · Recife · PE · fuso `America/Recife` · assinatura “Equipe MEPB · Voluntários” |
| Ministérios | Louvor, Mídia, Recepção, Sonoplastia, Infantil, Intercessão (com cor e ícone) |
| Funções | 22 cargos com descrição e requisitos (ex.: Baterista, Operador de Projeção, Professor Kids) |
| Tags | manhã/noite, líder de turno, em treinamento, toca de ouvido, tem carro, cuidado pastoral… |
| Modelos de culto | Domingo noite 19h, Domingo manhã 10h, Quarta 19h30, Ensaio do Louvor sábado 18h, Evento especial |
| Eventos | os cultos dos próximos 14 dias já `published`, com todas as vagas abertas |

Rodar `seed.sql` de novo não duplica nada.

---

## Papeis (RLS)

| Papel | Regra no banco |
| --- | --- |
| `master` (ADM Master) | `is_church_admin()` → igreja inteira + papéis |
| `admin` (ADM) | `is_church_admin()` |
| `leader` (Líder) | `is_church_manager()` → escreve cultos, escalas, pessoas, tags, modelos |
| `volunteer` | lê a igreja; escreve só a própria disponibilidade/humor |

As funções auxiliares ficam em `schema.sql`: `is_church_member`, `is_church_manager`, `is_church_admin`,
`led_departments` (ministérios que a pessoa lidera) e o RPC `request_access()` para quem ainda não tem login.

---

## Consultas úteis

```sql
-- cobertura dos próximos cultos
select title, event_date, covered || '/' || total as vagas, coverage_pct
from v_event_coverage where event_date >= current_date order by event_date;

-- quem está mais carregado no mês
select name, assignments, confirmed from v_volunteer_load
where month = date_trunc('month', current_date)::date order by assignments desc limit 10;

-- quem lidera cada ministério
select d.name as ministerio, v.name as lider
from departments d
join department_leaders dl on dl.department_id = d.id
join volunteers v on v.id = dl.volunteer_id
order by 1;
```

## Backup

```bash
# dump completo (formato custom, restaura com pg_restore)
pg_dump "$DATABASE_URL" -Fc -o -f mepb-$(date +%F).dump

# só os dados, para levar entre projetos
pg_dump "$DATABASE_URL" --data-only --table=churches --table=departments -f dados.sql
```

No Supabase, o plano gratuito **não tem backup automático** — agende esse `pg_dump` (cron local ou GitHub
Action) e guarde o arquivo fora do repositório. Detalhes em [`docs/banco-e-deploy.md`](../docs/banco-e-deploy.md).

## Validar antes de subir

```bash
pip install --break-system-packages pgserver "psycopg[binary]"
python3 db/validate-local.py
```

Sobe um Postgres local com os stubs do Supabase, roda o setup **duas vezes**
(idempotência), o primeiro acesso e exercita `bootstrap_state`, `save_state`,
`sync_access_requests` e `request_access`. Pega erro que o parser sozinho não pega
(`coalesce(uuid, '')`, `limit` dentro de `jsonb_agg`, coluna ambígua etc.).

## Problemas de login

`db/reset-senha.sql` define a senha de um e-mail existente em `auth.users` e confirma
a conta (usa `pgcrypto`, já instalado no Supabase). Troque o e-mail e a senha no topo
do bloco e rode no **SQL Editor**. É o caminho mais rápido quando o app responde
*"E-mail ou senha incorretos"*.

## Fila de WhatsApp (módulo novo)

`db/para-colar/04-whatsapp-fila.sql` — para bancos criados antes desta versão. Cria
`notification_queue`, `claim_notifications()`, `wa_token_info()`, `wa_token_confirm()` e
`wa_token_swap()`. Quem roda o `01-supabase-setup.sql` agora já tem tudo incluído.
