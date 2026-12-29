-- ============================================================================
-- MEPB · Voluntários — esquema PostgreSQL (testado em Supabase / Neon)
-- ----------------------------------------------------------------------------
-- Como aplicar:
--   1. Supabase → SQL Editor → cole este arquivo inteiro → Run
--   2. Neon / Railway / Postgres local → psql "$DATABASE_URL" -f db/schema.sql
--
-- Convenções
--   * ids em uuid (gen_random_uuid), timestamps em timestamptz
--   * nomes em inglês (código) / conteúdo em português (dados)
--   * multi-igreja desde o início: tudo pendurado em `churches`
--   * RLS ligado em todas as tabelas — o app fala com o banco via chave anon
-- ============================================================================

create extension if not exists pgcrypto;
create extension if not exists citext;

-- ============================================================================
-- 1. IGREJA, PESSOAS E PERMISSÕES
-- ============================================================================

create table if not exists churches (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  slug              citext unique,
  city              text,
  timezone          text not null default 'America/Recife',
  whatsapp_number   text,                             -- 5581999999999
  whatsapp_signature text,
  whatsapp_mode     text not null default 'link' check (whatsapp_mode in ('link', 'cloud')),
  logo_url          text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Perfil do voluntário (dados de negócio)
create table if not exists volunteers (
  id            uuid primary key default gen_random_uuid(),
  church_id     uuid not null references churches(id) on delete cascade,
  user_id       uuid references auth.users(id) on delete set null,  -- login no Supabase Auth
  name          text not null,
  email         citext,
  phone         text,
  birth_date    date,
  city          text,
  avatar_color  text default '#0A4E50',
  photo_url     text,
  status        text not null default 'pending' check (status in ('active', 'pending', 'inactive')),
  baptized      boolean not null default false,
  member_since  date,
  cell_group    text,
  instruments   text[] not null default '{}',
  notes         text,
  joined_at     timestamptz not null default now(),
  points        integer not null default 0,
  medals        text[] not null default '{}',
  check_ins     integer not null default 0,
  absences      integer not null default 0,
  swaps_covered integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (church_id, email)
);
create index if not exists volunteers_church_idx on volunteers (church_id, status);
create index if not exists volunteers_phone_idx on volunteers (phone);

-- Papel de cada pessoa dentro da igreja (admin / líder / voluntário)
create table if not exists memberships (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references churches(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  volunteer_id uuid references volunteers(id) on delete cascade,
  -- master = ADM Master (igreja + papéis) · admin = ADM · leader = líder · volunteer = voluntário
  role         text not null default 'volunteer' check (role in ('master', 'admin', 'leader', 'volunteer')),
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (church_id, user_id)
);
-- bases criadas antes do ADM Master precisam do novo check
alter table memberships drop constraint if exists memberships_role_check;
alter table memberships add constraint memberships_role_check
  check (role in ('master', 'admin', 'leader', 'volunteer'));

-- ============================================================================
-- 2. ESTRUTURA ORGANIZACIONAL
-- ============================================================================

create table if not exists departments (
  id          uuid primary key default gen_random_uuid(),
  church_id   uuid not null references churches(id) on delete cascade,
  name        text not null,
  description text,
  color       text not null default '#0A4E50',
  icon        text not null default 'users',
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (church_id, name)
);

-- Líderes de um ministério (N:N)
create table if not exists department_leaders (
  department_id uuid not null references departments(id) on delete cascade,
  volunteer_id  uuid not null references volunteers(id) on delete cascade,
  primary key (department_id, volunteer_id)
);

-- Funções/cargos (com subfunções via parent_id)
create table if not exists role_functions (
  id            uuid primary key default gen_random_uuid(),
  church_id     uuid not null references churches(id) on delete cascade,
  department_id uuid not null references departments(id) on delete cascade,
  parent_id     uuid references role_functions(id) on delete set null,
  name          text not null,
  description   text,
  requirements  text[] not null default '{}',
  color         text not null default '#0A4E50',
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  unique (department_id, name)
);

create table if not exists tags (
  id        uuid primary key default gen_random_uuid(),
  church_id uuid not null references churches(id) on delete cascade,
  name      text not null,
  color     text not null default '#349194',
  tag_group text not null default 'perfil' check (tag_group in ('disponibilidade', 'perfil', 'logistica', 'cuidado')),
  unique (church_id, name)
);

create table if not exists teams (
  id            uuid primary key default gen_random_uuid(),
  church_id     uuid not null references churches(id) on delete cascade,
  department_id uuid not null references departments(id) on delete cascade,
  name          text not null,
  note          text,
  created_at    timestamptz not null default now()
);

create table if not exists team_members (
  team_id      uuid not null references teams(id) on delete cascade,
  volunteer_id uuid not null references volunteers(id) on delete cascade,
  primary key (team_id, volunteer_id)
);

create table if not exists volunteer_departments (
  volunteer_id  uuid not null references volunteers(id) on delete cascade,
  department_id uuid not null references departments(id) on delete cascade,
  primary key (volunteer_id, department_id)
);

create table if not exists volunteer_roles (
  volunteer_id uuid not null references volunteers(id) on delete cascade,
  role_id      uuid not null references role_functions(id) on delete cascade,
  level        smallint not null default 3 check (level between 1 and 5),
  primary key (volunteer_id, role_id)
);

create table if not exists volunteer_tags (
  volunteer_id uuid not null references volunteers(id) on delete cascade,
  tag_id       uuid not null references tags(id) on delete cascade,
  primary key (volunteer_id, tag_id)
);

-- ============================================================================
-- 3. DISPONIBILIDADE E CUIDADO
-- ============================================================================

create table if not exists availabilities (
  id                uuid primary key default gen_random_uuid(),
  church_id         uuid not null references churches(id) on delete cascade,
  volunteer_id      uuid not null references volunteers(id) on delete cascade,
  month             date not null,                          -- sempre dia 01
  blocked_dates     date[] not null default '{}',           -- datas em que NÃO pode servir
  periods           text[] not null default '{morning,afternoon,evening}',
  note              text,
  submitted_at      timestamptz not null default now(),
  unique (volunteer_id, month)
);
create index if not exists availabilities_month_idx on availabilities (church_id, month);

create table if not exists mood_entries (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references churches(id) on delete cascade,
  volunteer_id uuid not null references volunteers(id) on delete cascade,
  score        smallint not null check (score between 1 and 5),
  note         text,
  created_at   timestamptz not null default now()
);
create index if not exists mood_entries_vol_idx on mood_entries (volunteer_id, created_at desc);

-- ============================================================================
-- 4. EVENTOS, TEMPLATES E ESCALAS
-- ============================================================================

create table if not exists event_templates (
  id              uuid primary key default gen_random_uuid(),
  church_id       uuid not null references churches(id) on delete cascade,
  name            text not null,
  start_time      time not null default '19:00',
  end_time        time not null default '21:00',
  weekday         smallint check (weekday between 0 and 6),  -- null = evento especial
  notes           text,
  created_at      timestamptz not null default now()
);

create table if not exists template_slots (
  id            uuid primary key default gen_random_uuid(),
  template_id   uuid not null references event_templates(id) on delete cascade,
  role_id       uuid not null references role_functions(id) on delete cascade,
  department_id uuid not null references departments(id) on delete cascade,
  quantity      smallint not null default 1 check (quantity > 0)
);

create table if not exists events (
  id            uuid primary key default gen_random_uuid(),
  church_id     uuid not null references churches(id) on delete cascade,
  template_id   uuid references event_templates(id) on delete set null,
  title         text not null,
  event_date    date not null,
  start_time    time not null,
  end_time      time not null,
  location      text,
  status        text not null default 'draft' check (status in ('draft', 'published', 'done', 'cancelled')),
  is_special    boolean not null default false,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists events_date_idx on events (church_id, event_date desc);
create index if not exists events_status_idx on events (church_id, status);

create table if not exists event_slots (
  id             uuid primary key default gen_random_uuid(),
  church_id      uuid not null references churches(id) on delete cascade,
  event_id       uuid not null references events(id) on delete cascade,
  role_id        uuid not null references role_functions(id) on delete restrict,
  department_id  uuid not null references departments(id) on delete restrict,
  volunteer_id   uuid references volunteers(id) on delete set null,
  status         text not null default 'open' check (status in ('open', 'assigned', 'confirmed', 'checked_in', 'absent')),
  confirmed_at   timestamptz,
  checked_in_at  timestamptz,
  -- regra de ouro: uma pessoa não pode ter duas vagas no mesmo evento
  unique (event_id, volunteer_id) deferrable initially deferred
);
create index if not exists event_slots_event_idx on event_slots (event_id);
create index if not exists event_slots_volunteer_idx on event_slots (volunteer_id);

create table if not exists run_sheet_items (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references events(id) on delete cascade,
  position      smallint not null default 0,
  time_label    text not null,
  title         text not null,
  minutes       smallint,
  owner         text,
  department_id uuid references departments(id) on delete set null
);

create table if not exists songs (
  id       uuid primary key default gen_random_uuid(),
  church_id uuid not null references churches(id) on delete cascade,
  title    text not null,
  artist   text,
  song_key text,
  bpm      smallint,
  spotify  text,
  deezer   text,
  cifra    text,
  lyrics   text,
  duration text,
  created_at timestamptz not null default now()
);

create table if not exists event_songs (
  event_id  uuid not null references events(id) on delete cascade,
  song_id   uuid not null references songs(id) on delete cascade,
  position  smallint not null default 0,
  primary key (event_id, song_id)
);

-- ============================================================================
-- 5. TROCAS, NOTIFICAÇÕES E LOG DE MENSAGENS
-- ============================================================================

create table if not exists swaps (
  id            uuid primary key default gen_random_uuid(),
  church_id     uuid not null references churches(id) on delete cascade,
  event_id      uuid not null references events(id) on delete cascade,
  slot_id       uuid not null references event_slots(id) on delete cascade,
  requester_id  uuid not null references volunteers(id) on delete cascade,
  role_id       uuid references role_functions(id) on delete set null,
  reason        text,
  status        text not null default 'open' check (status in ('open', 'accepted', 'approved', 'declined', 'expired')),
  accepted_by   uuid references volunteers(id) on delete set null,
  resolved_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists swaps_status_idx on swaps (church_id, status);

create table if not exists swap_candidates (
  swap_id      uuid not null references swaps(id) on delete cascade,
  volunteer_id uuid not null references volunteers(id) on delete cascade,
  primary key (swap_id, volunteer_id)
);

create table if not exists notifications (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references churches(id) on delete cascade,
  volunteer_id uuid references volunteers(id) on delete cascade,  -- null = todos
  title        text not null,
  body         text,
  kind         text not null default 'system' check (kind in ('schedule', 'swap', 'approval', 'care', 'system')),
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists notifications_vol_idx on notifications (volunteer_id, created_at desc);

-- Histórico de tudo que saiu (ou foi preparado) para o WhatsApp.
create table if not exists message_log (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references churches(id) on delete cascade,
  volunteer_id uuid references volunteers(id) on delete set null,
  phone        text not null,
  body         text not null,
  channel      text not null default 'wa_link' check (channel in ('wa_link', 'wa_cloud', 'push', 'email')),
  status       text not null default 'prepared' check (status in ('prepared', 'sent', 'delivered', 'failed')),
  provider_id  text,
  error        text,
  created_at   timestamptz not null default now()
);

-- ============================================================================
-- 6. ACESSOS, FORMULÁRIOS E LGPD
-- ============================================================================

create table if not exists access_requests (
  id            uuid primary key default gen_random_uuid(),
  church_id     uuid not null references churches(id) on delete cascade,
  name          text not null,
  email         citext not null,
  phone         text not null,
  department_id uuid references departments(id) on delete set null,
  message       text,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by    uuid references volunteers(id) on delete set null,
  decided_at    timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists access_requests_status_idx on access_requests (church_id, status);

create table if not exists password_reset_requests (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references churches(id) on delete cascade,
  email        citext not null,
  token        text not null unique,
  status       text not null default 'pending' check (status in ('pending', 'done')),
  requested_at timestamptz not null default now(),
  resolved_at  timestamptz
);

create table if not exists form_definitions (
  id          uuid primary key default gen_random_uuid(),
  church_id   uuid not null references churches(id) on delete cascade,
  title       text not null,
  subtitle    text,
  description text,
  welcome_message text,
  accent      text default '#0A4E50',
  published   boolean not null default true,
  fields      jsonb not null default '[]'::jsonb,
  updated_at  timestamptz not null default now()
);

create table if not exists form_submissions (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references churches(id) on delete cascade,
  form_id      uuid references form_definitions(id) on delete set null,
  volunteer_id uuid references volunteers(id) on delete cascade,
  answers      jsonb not null default '{}'::jsonb,
  submitted_at timestamptz not null default now()
);

create table if not exists term_versions (
  id        uuid primary key default gen_random_uuid(),
  church_id uuid not null references churches(id) on delete cascade,
  title     text not null,
  version   text not null,
  body      text not null,
  updated_at timestamptz not null default now(),
  unique (church_id, version)
);

create table if not exists term_acceptances (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references churches(id) on delete cascade,
  volunteer_id uuid not null references volunteers(id) on delete cascade,
  term_id      uuid references term_versions(id) on delete set null,
  accepted_at  timestamptz not null default now(),
  ip           inet,
  user_agent   text
);

-- ============================================================================
-- 7. TRIGGERS
-- ============================================================================

create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

do $$
declare
  t text;
begin
  foreach t in array array['churches', 'volunteers', 'events', 'form_definitions'] loop
    execute format('drop trigger if exists trg_%s_updated on %I', t, t);
    execute format('create trigger trg_%s_updated before update on %I for each row execute function set_updated_at()', t, t);
  end loop;
end;
$$;

-- ============================================================================
-- 8. RLS (Supabase) — cada pessoa só enxerga a própria igreja
-- ----------------------------------------------------------------------------
-- Em Postgres puro (Neon, Railway, Docker) crie o stub abaixo ANTES de rodar
-- esta seção; no Supabase ele já existe e deve ser ignorado:
--   create schema if not exists auth;
--   create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
-- ============================================================================

create or replace function is_church_member(target uuid) returns boolean as $$
  select exists (
    select 1 from memberships m
    where m.church_id = target and m.user_id = auth.uid() and m.active
  );
$$ language sql security definer stable;

-- ADM Master e ADM: enxergam a igreja inteira
create or replace function is_church_admin(target uuid) returns boolean as $$
  select exists (
    select 1 from memberships m
    where m.church_id = target and m.user_id = auth.uid() and m.active and m.role in ('master', 'admin')
  );
$$ language sql security definer stable;

-- Líder ou acima: cadastra cultos/horários, gera escalas e adiciona pessoas
create or replace function is_church_manager(target uuid) returns boolean as $$
  select exists (
    select 1 from memberships m
    where m.church_id = target and m.user_id = auth.uid() and m.active and m.role in ('master', 'admin', 'leader')
  );
$$ language sql security definer stable;

-- Ministérios que a pessoa lidera (para filtrar escalas de líder)
create or replace function led_departments(target uuid) returns setof uuid as $$
  select dl.department_id
  from department_leaders dl
  join volunteers v on v.id = dl.volunteer_id
  join departments d on d.id = dl.department_id
  where v.user_id = auth.uid() and d.church_id = target;
$$ language sql security definer stable;

-- aplica RLS em todas as tabelas com church_id
do $$
declare
  t text;
begin
  foreach t in array array[
    'volunteers', 'memberships', 'departments', 'role_functions', 'tags', 'teams',
    'availabilities', 'mood_entries', 'event_templates', 'events', 'event_slots',
    'songs', 'swaps', 'notifications', 'message_log', 'access_requests',
    'password_reset_requests', 'form_definitions', 'form_submissions',
    'term_versions', 'term_acceptances'
  ] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end;
$$;

-- leitura para membros ativos da igreja
do $$
declare
  t text;
begin
  foreach t in array array[
    'volunteers', 'departments', 'role_functions', 'tags', 'teams',
    'availabilities', 'event_templates', 'events', 'event_slots', 'songs',
    'swaps', 'notifications', 'form_definitions', 'term_versions'
  ] loop
    execute format('drop policy if exists %I on %I', t || '_read', t);
    execute format('create policy %I on %I for select to authenticated using (is_church_member(church_id))', t || '_read', t);
  end loop;
end;
$$;

-- escrita para líderes/admins (o voluntário escreve apenas o que é dele)
do $$
declare
  t text;
begin
  foreach t in array array[
    'departments', 'role_functions', 'tags', 'teams', 'event_templates', 'events',
    'event_slots', 'songs', 'access_requests', 'message_log'
  ] loop
    execute format('drop policy if exists %I on %I', t || '_write', t);
    execute format(
      'create policy %I on %I for all to authenticated using (is_church_manager(church_id)) with check (is_church_manager(church_id))',
      t || '_write', t
    );
  end loop;
end;
$$;

-- disponibilidade: o próprio voluntário gerencia a dele
drop policy if exists availabilities_self on availabilities;
create policy availabilities_self on availabilities
  for all to authenticated
  using (is_church_member(church_id) and volunteer_id in (select id from volunteers where user_id = auth.uid()))
  with check (is_church_member(church_id));

drop policy if exists mood_self on mood_entries;
create policy mood_self on mood_entries
  for all to authenticated
  using (is_church_member(church_id))
  with check (is_church_member(church_id));

-- RPC pública: formulário de cadastro e "solicitar acesso" rodam sem login
create or replace function public.request_access(
  p_church uuid,
  p_name text,
  p_email text,
  p_phone text,
  p_department uuid default null,
  p_message text default null
) returns uuid as $$
declare
  new_id uuid;
begin
  insert into access_requests (church_id, name, email, phone, department_id, message)
  values (p_church, p_name, p_email, p_phone, p_department, p_message)
  returning id into new_id;
  return new_id;
end;
$$ language plpgsql security definer;

grant execute on function public.request_access(uuid, text, text, text, uuid, text) to anon, authenticated;

-- ============================================================================
-- 9. VIEWS DE APOIO (relatórios)
-- ============================================================================

create or replace view v_event_coverage as
select
  e.id as event_id,
  e.church_id,
  e.title,
  e.event_date,
  count(s.id) as total_slots,
  count(s.volunteer_id) as filled_slots,
  count(s.id) filter (where s.status = 'checked_in') as present,
  round(
    100.0 * count(s.volunteer_id) / greatest(count(s.id), 1)
  ) as coverage_pct
from events e
left join event_slots s on s.event_id = e.id
group by e.id;

create or replace view v_volunteer_load as
select
  v.id as volunteer_id,
  v.church_id,
  v.name,
  date_trunc('month', e.event_date)::date as month,
  count(s.id) as assignments,
  count(s.id) filter (where s.status in ('confirmed', 'checked_in')) as confirmed
from volunteers v
left join event_slots s on s.volunteer_id = v.id
left join events e on e.id = s.event_id
where v.status = 'active'
group by v.id, v.church_id, v.name, date_trunc('month', e.event_date);

-- ============================================================================
-- 10. PRIMEIRO ACESSO (exemplo)
-- ----------------------------------------------------------------------------
--   insert into churches (name, city, slug, whatsapp_number)
--   values ('Igreja MEPB', 'Recife · PE', 'mepb', '5581999999999')
--   returning id;
--
--   depois de criar o usuário no Supabase Auth:
--   insert into memberships (church_id, user_id, role)
--   values ('<church_id>', '<auth_user_id>', 'master');   -- master | admin | leader | volunteer
--
--   ou rode db/seed.sql, que já cria a igreja, os ministérios, as funções e os modelos de culto.
-- ============================================================================
