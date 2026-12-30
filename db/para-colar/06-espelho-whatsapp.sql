-- ============================================================================
-- MEPB · Voluntários — ESPELHO DAS CONVERSAS DO WHATSAPP
-- ----------------------------------------------------------------------------
-- Só precisa deste arquivo quem já rodou o 05-conversas-whatsapp.sql antes.
-- Quem roda o 05 agora (ou o 01) já tem tudo. É idempotente.
--
-- Cria: chat_threads (lista de conversas, grupos e não lidas) e as colunas
--       is_group/author em chat_messages.
-- GERADO por db/build-supabase-setup.sh (recorte do schema.sql).
-- ============================================================================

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
