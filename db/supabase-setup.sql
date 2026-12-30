-- ============================================================================
-- MEPB · Voluntários — SETUP COMPLETO PARA SUPABASE
-- ----------------------------------------------------------------------------
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run.
-- Ele cria as tabelas, políticas, funções, views e os dados iniciais da igreja.
-- É idempotente: pode rodar de novo sem duplicar nada.
--
-- GERADO por db/build-supabase-setup.sh a partir de schema.sql + seed.sql.
-- Edite os originais, não este arquivo.
-- ============================================================================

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

-- ============================================================================
-- 11. MODO NUVEM (ponte)
-- ----------------------------------------------------------------------------
-- O app guarda o estado de trabalho da igreja em `church_state.data` (JSONB),
-- com controle de versão. Assim todas as telas continuam funcionando iguais,
-- mas os dados passam a ser compartilhados entre dispositivos e usuários.
-- As tabelas normalizadas continuam sendo a fonte para relatórios e para a
-- migração definitiva (ver docs/banco-e-deploy.md).
-- ============================================================================

create table if not exists church_state (
  church_id  uuid primary key references churches(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  version    integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references volunteers(id) on delete set null
);

alter table church_state enable row level security;

drop policy if exists church_state_read on church_state;
create policy church_state_read on church_state
  for select to authenticated using (is_church_member(church_id));

drop policy if exists church_state_insert on church_state;
create policy church_state_insert on church_state
  for insert to authenticated with check (is_church_member(church_id));

drop policy if exists church_state_update on church_state;
create policy church_state_update on church_state
  for update to authenticated using (is_church_member(church_id)) with check (is_church_member(church_id));

-- sessão do WhatsApp (Baileys) e metadados do serviço — só service_role acessa
create table if not exists whatsapp_session (
  id         text primary key,
  church_id  uuid references churches(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table whatsapp_session enable row level security;

-- cada pessoa pode ler o próprio vínculo; ADM/Master administram os vínculos
drop policy if exists memberships_self on memberships;
create policy memberships_self on memberships
  for select to authenticated using (user_id = auth.uid() or is_church_admin(church_id));

drop policy if exists memberships_manage on memberships;
create policy memberships_manage on memberships
  for all to authenticated
  using (is_church_admin(church_id))
  with check (is_church_admin(church_id));

-- ADM/líder leem as solicitações de acesso (para a triagem no app)
drop policy if exists access_requests_read on access_requests;
create policy access_requests_read on access_requests
  for select to authenticated using (is_church_manager(church_id));

-- ---------------------------------------------------------------------------
-- RPC: igreja pelo slug (usado no cadastro público, antes do login)
-- ---------------------------------------------------------------------------
create or replace function public.church_by_slug(p_slug text)
returns uuid as $$
  select id from churches where slug = p_slug limit 1;
$$ language sql security definer stable;

grant execute on function public.church_by_slug(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- RPC: estado inicial da igreja a partir das tabelas normalizadas
-- ---------------------------------------------------------------------------
create or replace function public.bootstrap_state(p_church uuid)
returns jsonb as $$
declare
  result jsonb;
begin
  if not is_church_member(p_church) then
    raise exception 'sem acesso a esta igreja';
  end if;

  select jsonb_build_object(
    'version', 4,
    'settings', jsonb_build_object(
      'name', c.name,
      'city', coalesce(c.city, ''),
      'timezone', c.timezone,
      'whatsappNumber', coalesce(c.whatsapp_number, ''),
      'whatsappSignature', coalesce(c.whatsapp_signature, 'Equipe MEPB · Voluntários'),
      'whatsappMode', c.whatsapp_mode,
      'whatsappEnabled', true,
      'pushEnabled', true,
      'reminderHours', 24,
      'availabilityWindowDays', 10,
      'autoScheduleBalance', 60,
      'requireApproval', true,
      'checkinRadius', 200,
      'autoRemind', true,
      'remindOnEventDay', true,
      'remindTime', '09:00'
    ),
    'departments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id,
        'name', d.name,
        'icon', d.icon,
        'description', coalesce(d.description, ''),
        'color', d.color,
        'leaderId', (
          select v.id from department_leaders dl
          join volunteers v on v.id = dl.volunteer_id
          where dl.department_id = d.id limit 1
        ),
        'leaderIds', coalesce((
          select jsonb_agg(dl.volunteer_id) from department_leaders dl where dl.department_id = d.id
        ), '[]'::jsonb),
        'active', d.active,
        'createdAt', d.created_at
      ) order by d.name)
      from departments d where d.church_id = c.id
    ), '[]'::jsonb),
    'roles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'departmentId', r.department_id,
        'name', r.name,
        'parentId', r.parent_id,
        'description', coalesce(r.description, ''),
        'requirements', to_jsonb(r.requirements),
        'color', r.color,
        'active', r.active
      ) order by r.name)
      from role_functions r where r.church_id = c.id
    ), '[]'::jsonb),
    'tags', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'color', t.color, 'group', t.tag_group
      ) order by t.name)
      from tags t where t.church_id = c.id
    ), '[]'::jsonb),
    'templates', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', tpl.id,
        'name', tpl.name,
        'departmentIds', coalesce((
          select jsonb_agg(distinct ts.department_id) from template_slots ts where ts.template_id = tpl.id
        ), '[]'::jsonb),
        'slots', coalesce((
          select jsonb_agg(jsonb_build_object('roleId', ts.role_id, 'quantity', ts.quantity))
          from template_slots ts where ts.template_id = tpl.id
        ), '[]'::jsonb),
        'startTime', to_char(tpl.start_time, 'HH24:MI'),
        'endTime', to_char(tpl.end_time, 'HH24:MI'),
        'weekday', tpl.weekday,
        'recurrence', case
          when tpl.weekday is null then 'Evento especial'
          else (array['Domingos','Segundas','Terças','Quartas','Quintas','Sextas','Sábados'])[tpl.weekday + 1]
               || ' · ' || to_char(tpl.start_time, 'HH24"h"MI')
        end,
        'notes', coalesce(tpl.notes, '')
      ) order by tpl.name)
      from event_templates tpl where tpl.church_id = c.id
    ), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id,
        'templateId', e.template_id,
        'title', e.title,
        'date', to_char(e.event_date, 'YYYY-MM-DD'),
        'startTime', to_char(e.start_time, 'HH24:MI'),
        'endTime', to_char(e.end_time, 'HH24:MI'),
        'location', coalesce(e.location, ''),
        'status', e.status,
        'departmentIds', coalesce((
          select jsonb_agg(distinct s.department_id) from event_slots s where s.event_id = e.id
        ), '[]'::jsonb),
        'slots', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', s.id,
            'roleId', s.role_id,
            'departmentId', s.department_id,
            'volunteerId', s.volunteer_id,
            'status', s.status,
            'confirmedAt', s.confirmed_at,
            'checkedInAt', s.checked_in_at
          ))
          from event_slots s where s.event_id = e.id
        ), '[]'::jsonb),
        'runSheet', '[]'::jsonb,
        'setlist', '[]'::jsonb,
        'notes', coalesce(e.notes, ''),
        'isSpecial', e.is_special
      ) order by e.event_date, e.start_time)
      from events e
      where e.church_id = c.id and e.event_date >= current_date - 30
    ), '[]'::jsonb),
    'volunteers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id,
        'name', v.name,
        'email', coalesce(v.email::text, ''),
        'phone', coalesce(v.phone, ''),
        'birthDate', coalesce(to_char(v.birth_date, 'YYYY-MM-DD'), ''),
        'city', coalesce(v.city, ''),
        'avatarColor', coalesce(v.avatar_color, '#0A4E50'),
        'photo', v.photo_url,
        'status', v.status,
        'departmentIds', coalesce((
          select jsonb_agg(vd.department_id) from volunteer_departments vd where vd.volunteer_id = v.id
        ), '[]'::jsonb),
        'roles', coalesce((
          select jsonb_agg(jsonb_build_object('roleId', vr.role_id, 'level', vr.level))
          from volunteer_roles vr where vr.volunteer_id = v.id
        ), '[]'::jsonb),
        'tagIds', coalesce((
          select jsonb_agg(vt.tag_id) from volunteer_tags vt where vt.volunteer_id = v.id
        ), '[]'::jsonb),
        'teamIds', coalesce((
          select jsonb_agg(tm.team_id) from team_members tm where tm.volunteer_id = v.id
        ), '[]'::jsonb),
        'baptized', v.baptized,
        'memberSince', coalesce(to_char(v.member_since, 'YYYY-MM-DD'), ''),
        'cellGroup', coalesce(v.cell_group, ''),
        'instruments', to_jsonb(v.instruments),
        'notes', coalesce(v.notes, ''),
        'joinedAt', to_char(v.joined_at, 'YYYY-MM-DD'),
        'points', v.points,
        'medals', to_jsonb(v.medals),
        'moodHistory', coalesce((
          select jsonb_agg(jsonb_build_object('score', m.score, 'note', m.note, 'at', m.created_at) order by m.created_at)
          from mood_entries m where m.volunteer_id = v.id
        ), '[]'::jsonb),
        'checkIns', v.check_ins,
        'absences', v.absences,
        'swapsCovered', v.swaps_covered
      ) order by v.name)
      from volunteers v where v.church_id = c.id
    ), '[]'::jsonb),
    'availability', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id,
        'volunteerId', a.volunteer_id,
        'month', to_char(a.month, 'YYYY-MM'),
        'blockedDates', to_jsonb(a.blocked_dates),
        'periods', to_jsonb(a.periods),
        'submittedAt', a.submitted_at,
        'note', a.note
      ))
      from availabilities a where a.church_id = c.id
    ), '[]'::jsonb),
    'notifications', coalesce((
      select jsonb_agg(recent.item)
      from (
        select jsonb_build_object(
          'id', n.id, 'title', n.title, 'body', n.body,
          'at', n.created_at, 'read', n.read_at is not null, 'kind', n.kind
        ) as item
        from notifications n
        where n.church_id = c.id
        order by n.created_at desc
        limit 200
      ) recent
    ), '[]'::jsonb),
    'accessRequests', coalesce((
      select jsonb_agg(recent.item)
      from (
        select jsonb_build_object(
          'id', ar.id, 'name', ar.name, 'email', ar.email::text, 'phone', ar.phone,
          'departmentId', ar.department_id, 'message', ar.message,
          'status', ar.status, 'createdAt', ar.created_at
        ) as item
        from access_requests ar
        where ar.church_id = c.id
        order by ar.created_at desc
        limit 200
      ) recent
    ), '[]'::jsonb),
    'users', '[]'::jsonb,
    'passwordResets', '[]'::jsonb,
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', tm.id, 'departmentId', tm.department_id, 'name', tm.name, 'note', coalesce(tm.note, ''),
        'members', coalesce((
          select jsonb_agg(mem.volunteer_id) from team_members mem where mem.team_id = tm.id
        ), '[]'::jsonb)
      ) order by tm.name)
      from teams tm where tm.church_id = c.id
    ), '[]'::jsonb),
    'songs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'title', s.title, 'artist', coalesce(s.artist, ''),
        'key', coalesce(s.song_key, ''), 'bpm', coalesce(s.bpm, 0),
        'spotify', s.spotify, 'deezer', s.deezer, 'cifra', s.cifra,
        'lyrics', s.lyrics, 'duration', s.duration
      ) order by s.title)
      from songs s where s.church_id = c.id
    ), '[]'::jsonb),
    'swaps', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'eventId', s.event_id, 'slotId', s.slot_id,
        'requesterId', s.requester_id, 'roleId', s.role_id,
        'reason', coalesce(s.reason, ''), 'status', s.status, 'createdAt', s.created_at,
        'candidates', coalesce((
          select jsonb_agg(sc.volunteer_id) from swap_candidates sc where sc.swap_id = s.id
        ), '[]'::jsonb),
        'acceptedBy', s.accepted_by, 'resolvedAt', s.resolved_at
      ))
      from swaps s where s.church_id = c.id
    ), '[]'::jsonb)
  )
  into result
  from churches c
  where c.id = p_church;

  return result;
end;
$$ language plpgsql security definer;

grant execute on function public.bootstrap_state(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: solicitações pendentes/decididas (a triagem precisa ver quem se cadastrou)
-- ---------------------------------------------------------------------------
create or replace function public.sync_access_requests(p_church uuid)
returns jsonb as $$
begin
  if not is_church_manager(p_church) then
    raise exception 'sem permissão para ver as solicitações desta igreja';
  end if;
  return coalesce((
    select jsonb_agg(recent.item)
    from (
      select jsonb_build_object(
        'id', ar.id,
        'name', ar.name,
        'email', ar.email::text,
        'phone', ar.phone,
        'departmentId', ar.department_id,
        'message', ar.message,
        'status', ar.status,
        'createdAt', ar.created_at
      ) as item
      from access_requests ar
      where ar.church_id = p_church and ar.status = 'pending'
      order by ar.created_at desc
      limit 200
    ) recent
  ), '[]'::jsonb);
end;
$$ language plpgsql security definer;

grant execute on function public.sync_access_requests(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: grava o estado com controle de versão (evita sobrescrever alterações)
-- ---------------------------------------------------------------------------
create or replace function public.save_state(p_church uuid, p_data jsonb, p_version integer)
returns integer as $$
declare
  v_new integer;
begin
  if not is_church_member(p_church) then
    raise exception 'sem acesso a esta igreja';
  end if;

  update church_state
     set data = p_data,
         version = version + 1,
         updated_at = now(),
         updated_by = (select id from volunteers where user_id = auth.uid() limit 1)
   where church_id = p_church and version = p_version
   returning version into v_new;

  if v_new is null then
    raise exception 'outra pessoa salvou antes de você' using errcode = '40001';
  end if;

  return v_new;
end;
$$ language plpgsql security definer;

grant execute on function public.save_state(uuid, jsonb, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: aprovação de acesso (cria vínculo + voluntário, ou reaproveita)
-- ---------------------------------------------------------------------------
create or replace function public.approve_access(p_request uuid, p_role text default 'volunteer')
returns uuid as $$
declare
  req     access_requests;
  v_user  uuid;
  v_vol   uuid;
begin
  select * into req from access_requests where id = p_request;
  if not found then
    raise exception 'solicitação não encontrada';
  end if;
  if not is_church_manager(req.church_id) then
    raise exception 'sem permissão para aprovar nesta igreja';
  end if;
  if p_role not in ('master', 'admin', 'leader', 'volunteer') then
    raise exception 'papel inválido: %', p_role;
  end if;

  select id into v_user from auth.users where lower(email) = lower(req.email) limit 1;

  select id into v_vol from volunteers
   where church_id = req.church_id and lower(email::text) = lower(req.email) limit 1;

  if v_vol is null then
    insert into volunteers (church_id, user_id, name, email, phone, status, joined_at)
    values (req.church_id, v_user, req.name, req.email, req.phone, 'active', now())
    returning id into v_vol;
  else
    update volunteers
       set user_id = coalesce(v_user, user_id),
           status = 'active',
           name = case when req.name is null or req.name = '' then name else req.name end
     where id = v_vol;
  end if;

  if req.department_id is not null then
    insert into volunteer_departments (volunteer_id, department_id)
    values (v_vol, req.department_id)
    on conflict do nothing;
  end if;

  if v_user is not null then
    insert into memberships (church_id, user_id, volunteer_id, role)
    values (req.church_id, v_user, v_vol, p_role)
    on conflict (church_id, user_id)
    do update set role = excluded.role, volunteer_id = excluded.volunteer_id, active = true;
  end if;

  update access_requests
     set status = 'approved', decided_at = now(),
         decided_by = (select id from volunteers where user_id = auth.uid() limit 1)
   where id = p_request;

  return v_vol;
end;
$$ language plpgsql security definer;

grant execute on function public.approve_access(uuid, text) to authenticated;

create or replace function public.reject_access(p_request uuid)
returns void as $$
declare
  req access_requests;
begin
  select * into req from access_requests where id = p_request;
  if not found then
    raise exception 'solicitação não encontrada';
  end if;
  if not is_church_manager(req.church_id) then
    raise exception 'sem permissão';
  end if;
  update access_requests
     set status = 'rejected', decided_at = now(),
         decided_by = (select id from volunteers where user_id = auth.uid() limit 1)
   where id = p_request;
end;
$$ language plpgsql security definer;

grant execute on function public.reject_access(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: bucket `avatars` (fotos de perfil)
-- ---------------------------------------------------------------------------
do $do$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'buckets'
  ) then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('avatars', 'avatars', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
    on conflict (id) do update set public = true;

    execute 'drop policy if exists avatars_read on storage.objects';
    execute 'create policy avatars_read on storage.objects for select using (bucket_id = ''avatars'')';

    execute 'drop policy if exists avatars_write on storage.objects';
    execute 'create policy avatars_write on storage.objects for insert to authenticated with check (bucket_id = ''avatars'')';

    execute 'drop policy if exists avatars_update on storage.objects';
    execute 'create policy avatars_update on storage.objects for update to authenticated using (bucket_id = ''avatars'') with check (bucket_id = ''avatars'')';
  end if;
end
$do$;

-- canal novo para o WhatsApp Web (ponte por QR Code)
alter table message_log drop constraint if exists message_log_channel_check;
alter table message_log add constraint message_log_channel_check
  check (channel in ('wa_link', 'wa_cloud', 'wa_web', 'push', 'email'));

-- realtime do estado (o app escuta alterações de outras pessoas)
do $do$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table church_state;
  end if;
exception
  when duplicate_object then null;
end
$do$;

-- >>> WHATSAPP-CHAT-START
-- ============================================================================
-- CONVERSAS DO WHATSAPP (aba WhatsApp → Conversas)
-- ----------------------------------------------------------------------------
-- O worker (whatsapp/) grava aqui cada mensagem que entra e que sai do número
-- conectado, para a liderança ler as conversas dentro do app — sem abrir o
-- celular. O navegador só lê (RLS por igreja); quem escreve é o worker com a
-- service_role. Conversas antigas (antes da conexão) não são importadas.
-- ============================================================================

create table if not exists chat_messages (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references churches(id) on delete cascade,
  volunteer_id uuid references volunteers(id) on delete set null,
  jid          text not null,               -- 5581999999999@s.whatsapp.net
  phone        text not null,               -- só dígitos (DDI + DDD + número)
  direction    text not null check (direction in ('in', 'out')),
  body         text not null,
  push_name    text,                        -- nome que aparece no WhatsApp
  wa_id        text,                        -- id da mensagem no WhatsApp
  created_at   timestamptz not null default now()
);

-- grupos e autor da mensagem (para o espelho das conversas)
alter table chat_messages add column if not exists is_group boolean not null default false;
alter table chat_messages add column if not exists author text;

-- >>> WHATSAPP-MIRROR-START
-- ----------------------------------------------------------------------------
-- Lista de conversas (o "espelho" do WhatsApp dentro do app): nome, grupo,
-- não lidas e última mensagem. Mantida pelo worker a cada mensagem.
-- ----------------------------------------------------------------------------
create table if not exists chat_threads (
  church_id      uuid not null references churches(id) on delete cascade,
  jid            text not null,
  phone          text not null default '',
  name           text,
  is_group       boolean not null default false,
  unread         integer not null default 0,
  last_body      text,
  last_direction text check (last_direction in ('in', 'out')),
  last_at        timestamptz not null default now(),
  primary key (church_id, jid)
);
create index if not exists chat_threads_recent_idx
  on chat_threads (church_id, last_at desc);

alter table chat_threads enable row level security;

drop policy if exists chat_threads_read on chat_threads;
create policy chat_threads_read on chat_threads
  for select to authenticated using (is_church_manager(church_id));

-- marca o histórico sincronizado no pareamento (fila única de status)
-- >>> WHATSAPP-MIRROR-END

create index if not exists chat_messages_church_idx
  on chat_messages (church_id, created_at desc);
create index if not exists chat_messages_jid_idx
  on chat_messages (church_id, jid, created_at desc);
create unique index if not exists chat_messages_wa_idx
  on chat_messages (church_id, wa_id) where wa_id is not null;

alter table chat_messages enable row level security;

drop policy if exists chat_messages_read on chat_messages;
create policy chat_messages_read on chat_messages
  for select to authenticated using (is_church_manager(church_id));
-- <<< WHATSAPP-CHAT-END

-- >>> WHATSAPP-QUEUE-START
-- ============================================================================
-- FILA DE WHATSAPP (worker em whatsapp/) + LINKS COM TOKEN
-- ----------------------------------------------------------------------------
-- O app nunca fala com o WhatsApp: ele grava/escala mensagens aqui, e o worker
-- (Render Web Service, Baileys) reivindica e envia com controle de tentativas.
-- As funções wa_token_* permitem confirmar presença ou pedir troca por um link
-- recebido no WhatsApp, sem login.
-- ============================================================================

create table if not exists notification_queue (
  id              uuid primary key default gen_random_uuid(),
  church_id       uuid not null references churches(id) on delete cascade,
  volunteer_id    uuid references volunteers(id) on delete set null,
  event_id        uuid references events(id) on delete cascade,
  slot_id         uuid references event_slots(id) on delete cascade,
  kind            text not null default 'reminder'
                  check (kind in ('scale', 'reminder', 'cancel', 'test', 'manual')),
  recipient_name  text,
  recipient_phone text not null,
  message_body    text not null,
  action_token    text not null default replace(gen_random_uuid()::text, '-', ''),
  scheduled_at    timestamptz not null default now(),
  status          text not null default 'pending'
                  check (status in ('pending', 'processing', 'sent', 'failed', 'cancelled')),
  attempts        smallint not null default 0,
  error_message   text,
  sent_at         timestamptz,
  dedupe_key      text,          -- evita mensagem repetida ao reiniciar o worker
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists notification_queue_due_idx
  on notification_queue (status, scheduled_at);
create index if not exists notification_queue_church_idx
  on notification_queue (church_id, created_at desc);
create unique index if not exists notification_queue_token_idx
  on notification_queue (action_token);
create unique index if not exists notification_queue_dedupe_idx
  on notification_queue (dedupe_key) where dedupe_key is not null;

alter table notification_queue enable row level security;

-- só ADM Master/ADM enxergam a fila no app; quem escreve é o worker (service_role)
drop policy if exists notification_queue_read on notification_queue;
create policy notification_queue_read on notification_queue
  for select to authenticated using (is_church_admin(church_id));

-- ----------------------------------------------------------------------------
-- Reivindica até N mensagens vencidas de forma atômica (evita envio duplicado).
-- Chamada só pelo worker, com a secret/service_role key.
-- ----------------------------------------------------------------------------
create or replace function public.claim_notifications(p_limit integer default 10)
returns setof notification_queue as $$
  with due as (
    select id
      from notification_queue
     where status = 'pending'
       and scheduled_at <= now()
     order by scheduled_at
     limit greatest(1, least(coalesce(p_limit, 10), 50))
       for update skip locked
  )
  update notification_queue q
     set status = 'processing',
         attempts = q.attempts + 1,
         updated_at = now()
    from due
   where q.id = due.id
  returning q.*;
$$ language sql security definer;

revoke all on function public.claim_notifications(integer) from public;
grant execute on function public.claim_notifications(integer) to service_role;

-- ----------------------------------------------------------------------------
-- Link com token: consulta (usada pela página pública /escala/:acao/:token)
-- ----------------------------------------------------------------------------
create or replace function public.wa_token_info(p_token text)
returns jsonb as $$
declare
  v jsonb;
begin
  select jsonb_build_object(
           'ok', true,
           'kind', q.kind,
           'queueStatus', q.status,
           'volunteerName', coalesce(q.recipient_name, v.name, 'Voluntário(a)'),
           'eventTitle', coalesce(e.title, ''),
           'eventDate', coalesce(to_char(e.event_date, 'YYYY-MM-DD'), ''),
           'startTime', coalesce(to_char(e.start_time, 'HH24:MI'), ''),
           'location', coalesce(e.location, ''),
           'roleName', coalesce(r.name, ''),
           'slotStatus', coalesce(s.status, ''),
           'churchName', coalesce(c.name, 'MEPB'),
           'signature', coalesce(c.whatsapp_signature, '')
         )
    into v
    from notification_queue q
    join churches c on c.id = q.church_id
    left join volunteers v on v.id = q.volunteer_id
    left join event_slots s on s.id = q.slot_id
    left join events e on e.id = coalesce(s.event_id, q.event_id)
    left join role_functions r on r.id = s.role_id
   where q.action_token = p_token
   limit 1;

  return coalesce(v, jsonb_build_object('ok', false));
end;
$$ language plpgsql security definer stable;

grant execute on function public.wa_token_info(text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- Link com token: confirmar presença
-- ----------------------------------------------------------------------------
create or replace function public.wa_token_confirm(p_token text)
returns jsonb as $$
declare
  q notification_queue;
  v_slot uuid;
begin
  select * into q from notification_queue where action_token = p_token limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Link inválido ou expirado.');
  end if;
  if q.slot_id is null then
    return jsonb_build_object('ok', false, 'error', 'Esta mensagem não está ligada a uma escala.');
  end if;

  update event_slots
     set status = 'confirmed', confirmed_at = now()
   where id = q.slot_id
   returning id into v_slot;

  if v_slot is null then
    return jsonb_build_object('ok', false, 'error', 'A vaga não existe mais nesta escala.');
  end if;

  return wa_token_info(p_token) || jsonb_build_object('ok', true, 'action', 'confirmed');
end;
$$ language plpgsql security definer;

grant execute on function public.wa_token_confirm(text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- Link com token: pedir troca / avisar que não pode servir
-- ----------------------------------------------------------------------------
create or replace function public.wa_token_swap(p_token text, p_reason text default null)
returns jsonb as $$
declare
  q      notification_queue;
  v_slot event_slots;
begin
  select * into q from notification_queue where action_token = p_token limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Link inválido ou expirado.');
  end if;

  select * into v_slot from event_slots where id = q.slot_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'A vaga não existe mais nesta escala.');
  end if;
  if v_slot.volunteer_id is null then
    return jsonb_build_object('ok', false, 'error', 'Esta vaga já está aberta para outra pessoa.');
  end if;

  if exists (select 1 from swaps where slot_id = v_slot.id and status = 'open') then
    return wa_token_info(p_token) || jsonb_build_object('ok', true, 'action', 'swap', 'already', true);
  end if;

  insert into swaps (church_id, event_id, slot_id, requester_id, role_id, reason, status)
  values (q.church_id, v_slot.event_id, v_slot.id, v_slot.volunteer_id, v_slot.role_id,
          coalesce(p_reason, 'Pedido pelo link do WhatsApp'), 'open');

  insert into notifications (church_id, title, body, kind)
  values (q.church_id, 'Pedido de troca pelo WhatsApp',
          coalesce(q.recipient_name, 'Um voluntário') || ' avisou que não pode servir e pediu troca. Abra Escalas → Trocas para resolver.',
          'swap');

  return wa_token_info(p_token) || jsonb_build_object('ok', true, 'action', 'swap', 'already', false);
end;
$$ language plpgsql security definer;

grant execute on function public.wa_token_swap(text, text) to anon, authenticated;
-- <<< WHATSAPP-QUEUE-END

-- ============================================================================
-- SEED
-- ============================================================================

-- ============================================================================
-- MEPB · Voluntários — dados iniciais (seed)
-- ----------------------------------------------------------------------------
-- Rode DEPOIS de db/schema.sql. É idempotente: pode executar de novo sem
-- duplicar nada (`on conflict` / `not exists`).
--
--   Supabase → SQL Editor → cole este arquivo → Run
--   psql "$DATABASE_URL" -f db/seed.sql
--
-- Cria:
--   * igreja "Igreja MEPB" (slug `mepb`, fuso America/Recife)
--   * 6 ministérios com cor e ícone
--   * as funções de cada ministério, com requisitos
--   * 10 tags de perfil / disponibilidade / logística / cuidado
--   * 5 modelos de culto (domingo noite, domingo manhã, quarta, sábado e especial)
--   * as vagas de cada modelo (função + quantidade)
--   * os eventos dos próximos 14 dias já publicados, com as vagas abertas
--
-- Para trocar o número oficial da igreja antes de rodar:
--   update churches set whatsapp_number = '5581...' where slug = 'mepb';
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. IGREJA
-- ----------------------------------------------------------------------------
insert into churches (name, city, slug, timezone, whatsapp_number, whatsapp_signature, whatsapp_mode)
values ('Igreja MEPB', 'Recife · PE', 'mepb', 'America/Recife', null, 'Equipe MEPB · Voluntários', 'link')
on conflict (slug) do update
  set name = excluded.name,
      city = excluded.city,
      timezone = excluded.timezone,
      whatsapp_signature = excluded.whatsapp_signature;

-- ----------------------------------------------------------------------------
-- 2. MINISTÉRIOS
-- ----------------------------------------------------------------------------
insert into departments (church_id, name, description, color, icon)
select c.id, v.name, v.description, v.color, v.icon
from churches c
cross join (values
  ('Louvor',      'Equipe de música e adoração dos cultos e eventos.', '#349194', 'music'),
  ('Mídia',       'Projeção, transmissão, fotografia e redes sociais.', '#0A4E50', 'monitor-play'),
  ('Recepção',    'Acolhimento, orientação e estacionamento.',          '#4F8C88', 'hand-heart'),
  ('Sonoplastia', 'Operação de áudio, microfones e monitoração.',       '#51181E', 'audio-lines'),
  ('Infantil',    'Cuidado e ensino das crianças durante os cultos.',   '#A98F5F', 'baby'),
  ('Intercessão', 'Oração e intercessão antes e durante os encontros.', '#042120', 'flame')
) as v(name, description, color, icon)
where c.slug = 'mepb'
on conflict (church_id, name) do update
  set description = excluded.description,
      color = excluded.color,
      icon = excluded.icon;

-- ----------------------------------------------------------------------------
-- 3. FUNÇÕES DE CADA MINISTÉRIO
-- ----------------------------------------------------------------------------
insert into role_functions (church_id, department_id, name, description, requirements, color)
select c.id, d.id, v.name, v.description, v.requirements, v.color
from churches c
join departments d on d.church_id = c.id
join (values
  -- Louvor
  ('Louvor', 'Ministro de Louvor',  'Conduz o louvor, define repertório e direciona a banda.', array['Chegar 45 min antes', 'Definir tom e ordem das músicas', 'Vestimenta: social casual'], '#349194'),
  ('Louvor', 'Backing Vocal',       'Apoia o vocal principal com harmonias e segunda voz.',   array['Ensaio na quinta-feira', 'Saber harmonizar'], '#4F8C88'),
  ('Louvor', 'Guitarrista',         'Executa guitarra base e solos conforme o repertório.',   array['Ter pedalboard própria', 'Chegar 40 min antes'], '#6C2027'),
  ('Louvor', 'Baixista',            'Sustenta a harmonia e o groove da banda.',               array['Levar contrabaixo e cabo', 'Conhecer cifras em todos os tons'], '#2A6F74'),
  ('Louvor', 'Baterista',           'Conduz o ritmo e a dinâmica do louvor.',                 array['Chegar 1h antes para montar', 'Levar baquetas e fones'], '#51181E'),
  ('Louvor', 'Tecladista',          'Camadas de teclado, piano e pads.',                      array['Chegar 40 min antes', 'Levar fone de referência'], '#3D5C5A'),
  ('Louvor', 'Violonista',          'Violão base para cultos menores e salas.',               array['Afinador próprio'], '#2F6E68'),
  -- Mídia
  ('Mídia', 'Coordenador de Mídia',  'Organiza escalas, equipamentos e a equipe do culto.',   array['Chegar 1h antes', 'Conferir checklist de equipamentos'], '#0A4E50'),
  ('Mídia', 'Operador de Projeção',  'Projeta letras, avisos e versículos no telão.',         array['Chegar 40 min antes', 'Conferir playlist do Holyrics'], '#349194'),
  ('Mídia', 'Operador de Câmera',    'Captação de imagem para transmissão e registro.',       array['Chegar 40 min antes', 'Levar cartão de memória'], '#2A6F74'),
  ('Mídia', 'Fotógrafo',             'Cobertura fotográfica dos cultos e eventos.',           array['Sem flash durante a palavra', 'Entregar fotos em 48h'], '#4F8C88'),
  ('Mídia', 'Operador de Live',      'Configura transmissão e chat das redes.',               array['Testar internet 30 min antes'], '#1F5F4E'),
  -- Recepção
  ('Recepção', 'Líder de Recepção', 'Coordena a equipe do turno e a ocupação do templo.',     array['Chegar 50 min antes', 'Briefing com a equipe'], '#2F6E68'),
  ('Recepção', 'Recepcionista',     'Recebe, orienta e acolhe os visitantes.',                array['Chegar 40 min antes', 'Uniforme: camiseta da igreja'], '#4F8C88'),
  ('Recepção', 'Estacionamento',    'Organiza o fluxo de veículos e a segurança.',            array['Chegar 50 min antes', 'Colete refletivo'], '#2F7D5B'),
  -- Sonoplastia
  ('Sonoplastia', 'Técnico de Som', 'Opera mesa, microfones e monitoração do culto.',         array['Chegar 1h antes', 'Checklist de canais'], '#51181E'),
  ('Sonoplastia', 'Microfonista',   'Apoia a passagem de som e troca de microfones.',         array['Chegar 1h antes'], '#6B4A3A'),
  -- Infantil
  ('Infantil', 'Coordenador Infantil', 'Cuida da segurança e do planejamento do ministério.', array['Chegar 40 min antes', 'Checklist de presença'], '#A98F5F'),
  ('Infantil', 'Professor Kids',       'Ministra a aula conforme a faixa etária.',            array['Estudar a lição da semana', 'Chegar 30 min antes'], '#8A7550'),
  ('Infantil', 'Auxiliar Kids',        'Apoia o professor com as crianças.',                  array['Chegar 30 min antes'], '#6D5A2F'),
  -- Intercessão
  ('Intercessão', 'Líder de Intercessão', 'Conduz os momentos de oração da igreja.',         array['Chegar 1h antes', 'Trazer pedidos da semana'], '#0A4E50'),
  ('Intercessão', 'Intercessor',          'Intercede pelos cultos e pelas famílias.',        array['Chegar 50 min antes'], '#2A6F74')
) as v(dept, name, description, requirements, color) on v.dept = d.name
where c.slug = 'mepb'
on conflict (department_id, name) do update
  set description = excluded.description,
      requirements = excluded.requirements,
      color = excluded.color;

-- ----------------------------------------------------------------------------
-- 4. TAGS
-- ----------------------------------------------------------------------------
insert into tags (church_id, name, color, tag_group)
select c.id, v.name, v.color, v.tag_group
from churches c
cross join (values
  ('Somente manhã',    '#349194', 'disponibilidade'),
  ('Somente noite',    '#0A4E50', 'disponibilidade'),
  ('Líder de turno',   '#2F7D5B', 'perfil'),
  ('Em treinamento',   '#A98F5F', 'perfil'),
  ('Toca de ouvido',   '#6C2027', 'perfil'),
  ('Família / casal',  '#51181E', 'logistica'),
  ('Tem carro',        '#2A6F74', 'logistica'),
  ('Precisa de carona','#6B8482', 'logistica'),
  ('Novo na equipe',   '#4F8C88', 'perfil'),
  ('Cuidado pastoral', '#8C2F34', 'cuidado')
) as v(name, color, tag_group)
where c.slug = 'mepb'
on conflict (church_id, name) do nothing;

-- ----------------------------------------------------------------------------
-- 5. MODELOS DE CULTO (dias e horários)
-- ----------------------------------------------------------------------------
insert into event_templates (church_id, name, start_time, end_time, weekday, notes)
select c.id, v.name, v.start_time::time, v.end_time::time, v.weekday::smallint, v.notes
from churches c
cross join (values
  ('Culto de Domingo — Noite',      '19:00', '21:00', 0, 'Culto principal da semana. Equipe chega 1h antes.'),
  ('Culto de Domingo — Manhã',      '10:00', '12:00', 0, 'Formato mais intimista, banda reduzida.'),
  ('Culto de Quarta — Oração',      '19:30', '21:00', 3, 'Culto de oração e intercessão.'),
  ('Ensaio do Louvor',              '18:00', '20:00', 6, 'Ensaio semanal da banda e dos vocais.'),
  ('Conferência / Evento Especial', '19:00', '22:00', null, 'Equipe ampliada, chegar 2h antes.')
) as v(name, start_time, end_time, weekday, notes)
where c.slug = 'mepb'
  and not exists (
    select 1 from event_templates t where t.church_id = c.id and t.name = v.name
  );

-- ----------------------------------------------------------------------------
-- 6. VAGAS DE CADA MODELO (função + quantidade)
-- ----------------------------------------------------------------------------
insert into template_slots (template_id, role_id, department_id, quantity)
select t.id, r.id, r.department_id, v.qty::smallint
from churches c
join event_templates t on t.church_id = c.id
join (values
  -- Domingo noite
  ('Culto de Domingo — Noite', 'Ministro de Louvor', 1),
  ('Culto de Domingo — Noite', 'Backing Vocal', 2),
  ('Culto de Domingo — Noite', 'Guitarrista', 1),
  ('Culto de Domingo — Noite', 'Baixista', 1),
  ('Culto de Domingo — Noite', 'Baterista', 1),
  ('Culto de Domingo — Noite', 'Tecladista', 1),
  ('Culto de Domingo — Noite', 'Operador de Projeção', 1),
  ('Culto de Domingo — Noite', 'Técnico de Som', 1),
  ('Culto de Domingo — Noite', 'Líder de Recepção', 1),
  ('Culto de Domingo — Noite', 'Recepcionista', 3),
  ('Culto de Domingo — Noite', 'Estacionamento', 1),
  ('Culto de Domingo — Noite', 'Professor Kids', 2),
  ('Culto de Domingo — Noite', 'Auxiliar Kids', 1),
  ('Culto de Domingo — Noite', 'Fotógrafo', 1),
  -- Domingo manhã
  ('Culto de Domingo — Manhã', 'Ministro de Louvor', 1),
  ('Culto de Domingo — Manhã', 'Backing Vocal', 1),
  ('Culto de Domingo — Manhã', 'Violonista', 1),
  ('Culto de Domingo — Manhã', 'Tecladista', 1),
  ('Culto de Domingo — Manhã', 'Operador de Projeção', 1),
  ('Culto de Domingo — Manhã', 'Técnico de Som', 1),
  ('Culto de Domingo — Manhã', 'Recepcionista', 2),
  ('Culto de Domingo — Manhã', 'Professor Kids', 1),
  ('Culto de Domingo — Manhã', 'Auxiliar Kids', 1),
  -- Quarta
  ('Culto de Quarta — Oração', 'Ministro de Louvor', 1),
  ('Culto de Quarta — Oração', 'Violonista', 1),
  ('Culto de Quarta — Oração', 'Tecladista', 1),
  ('Culto de Quarta — Oração', 'Operador de Projeção', 1),
  ('Culto de Quarta — Oração', 'Técnico de Som', 1),
  ('Culto de Quarta — Oração', 'Recepcionista', 1),
  ('Culto de Quarta — Oração', 'Líder de Intercessão', 1),
  ('Culto de Quarta — Oração', 'Intercessor', 2),
  -- Ensaio
  ('Ensaio do Louvor', 'Ministro de Louvor', 1),
  ('Ensaio do Louvor', 'Backing Vocal', 2),
  ('Ensaio do Louvor', 'Guitarrista', 1),
  ('Ensaio do Louvor', 'Baixista', 1),
  ('Ensaio do Louvor', 'Baterista', 1),
  ('Ensaio do Louvor', 'Tecladista', 1),
  -- Evento especial
  ('Conferência / Evento Especial', 'Ministro de Louvor', 1),
  ('Conferência / Evento Especial', 'Backing Vocal', 3),
  ('Conferência / Evento Especial', 'Guitarrista', 1),
  ('Conferência / Evento Especial', 'Baixista', 1),
  ('Conferência / Evento Especial', 'Baterista', 1),
  ('Conferência / Evento Especial', 'Tecladista', 1),
  ('Conferência / Evento Especial', 'Coordenador de Mídia', 1),
  ('Conferência / Evento Especial', 'Operador de Projeção', 2),
  ('Conferência / Evento Especial', 'Operador de Câmera', 2),
  ('Conferência / Evento Especial', 'Operador de Live', 1),
  ('Conferência / Evento Especial', 'Fotógrafo', 2),
  ('Conferência / Evento Especial', 'Técnico de Som', 2),
  ('Conferência / Evento Especial', 'Líder de Recepção', 1),
  ('Conferência / Evento Especial', 'Recepcionista', 4),
  ('Conferência / Evento Especial', 'Estacionamento', 2),
  ('Conferência / Evento Especial', 'Professor Kids', 3),
  ('Conferência / Evento Especial', 'Auxiliar Kids', 2),
  ('Conferência / Evento Especial', 'Líder de Intercessão', 1)
) as v(tpl, role_name, qty) on v.tpl = t.name
join role_functions r on r.church_id = c.id and r.name = v.role_name
where c.slug = 'mepb'
  and not exists (
    select 1 from template_slots s where s.template_id = t.id and s.role_id = r.id
  );

-- ----------------------------------------------------------------------------
-- 7. EVENTOS DOS PRÓXIMOS 14 DIAS (respeitando o dia da semana do modelo)
-- ----------------------------------------------------------------------------
insert into events (church_id, template_id, title, event_date, start_time, end_time, location, status)
select c.id, t.id, t.name, d.dt::date, t.start_time, t.end_time, 'Templo principal', 'published'
from churches c
join event_templates t on t.church_id = c.id
cross join generate_series(current_date + 1, current_date + 14, interval '1 day') as d(dt)
where c.slug = 'mepb'
  and t.weekday is not null
  and extract(dow from d.dt)::int = t.weekday
  and not exists (
    select 1 from events e
    where e.church_id = c.id and e.event_date = d.dt::date and e.title = t.name
  );

-- ----------------------------------------------------------------------------
-- 8. VAGAS ABERTAS DOS EVENTOS PUBLICADOS
-- ----------------------------------------------------------------------------
insert into event_slots (church_id, event_id, role_id, department_id, status)
select e.church_id, e.id, ts.role_id, ts.department_id, 'open'
from events e
join template_slots ts on ts.template_id = e.template_id
cross join generate_series(1, ts.quantity) as n
where e.status = 'published'
  and not exists (
    select 1 from event_slots s where s.event_id = e.id and s.role_id = ts.role_id
  );

-- ----------------------------------------------------------------------------
-- 9. CONFERIR
-- ----------------------------------------------------------------------------
-- select name, color from departments order by name;
-- select t.name, count(ts.id) as vagas from event_templates t
--   left join template_slots ts on ts.template_id = t.id group by t.name order by 1;
-- select title, event_date, status from events order by event_date limit 10;
