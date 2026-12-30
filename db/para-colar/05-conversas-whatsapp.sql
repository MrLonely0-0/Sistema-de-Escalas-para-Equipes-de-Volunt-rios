-- ============================================================================
-- MEPB · Voluntários — CONVERSAS DO WHATSAPP DENTRO DO APP
-- ----------------------------------------------------------------------------
-- Só precisa deste arquivo quem JÁ rodou o 01-supabase-setup.sql antes desta
-- versão (quem roda o 01 agora já tem tudo). É idempotente.
-- Cole no SQL Editor do Supabase e clique em Run.
--
-- Cria: chat_messages (mensagens que entram e saem do número conectado)
--       e a política de leitura para ADM Master/ADM.
-- GERADO por db/build-supabase-setup.sh (recorte do schema.sql).
-- ============================================================================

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
