#!/usr/bin/env python3
"""
Valida o SQL de produção num Postgres de verdade, sem precisar do Supabase.

    pip install --break-system-packages pgserver psycopg[binary]
    python3 db/validate-local.py

O script:
  1. regenera db/para-colar/ a partir de schema.sql + seed.sql;
  2. sobe um Postgres local (pgserver) com os stubs que o Supabase já traz
     (schema auth, storage, papéis anon/authenticated/service_role, publicação);
  3. roda 01-supabase-setup.sql DUAS vezes (checa idempotência);
  4. cria um usuário fictício em auth.users e roda 02-primeiro-acesso.sql;
  5. simula o JWT do ADM Master e exercita bootstrap_state, sync_access_requests,
     save_state (com e sem conflito de versão) e request_access.

Serve para pegar erro de sintaxe E erro de execução — o tipo de problema que só
aparece quando o SQL roda de fato (ex.: `coalesce(uuid, '')`).
"""
import json
import pathlib
import re
import subprocess
import sys

try:
    import pgserver
    import psycopg
except ImportError:
    sys.exit("Instale as dependências: pip install --break-system-packages pgserver 'psycopg[binary]'")

ROOT = pathlib.Path(__file__).resolve().parent.parent
SETUP = ROOT / "db" / "para-colar" / "01-supabase-setup.sql"
PRIMEIRO = ROOT / "db" / "para-colar" / "02-primeiro-acesso.sql"
MASTER_EMAIL = "ve445360@gmail.com"

STUB = r"""
drop schema if exists public cascade; create schema public;
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key default gen_random_uuid(), email text unique);
create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]);
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
do $$ begin
  if not exists (select 1 from pg_publication where pubname='supabase_realtime') then
    create publication supabase_realtime; end if; end $$;
"""

CHURCH = "(select id from churches where slug='mepb')"
fails = 0


def run(cur, label, sql, expect_error=False, show=False):
    global fails
    try:
        cur.execute(sql)
        rows = cur.fetchall() if cur.description else []
        if expect_error:
            fails += 1
            print(f"[FALHA] {label}: deveria ter dado erro, mas funcionou")
        else:
            print(f"[ok]   {label}" + (f" -> {str(rows)[:80]}" if show else ""))
        return rows
    except Exception as exc:  # noqa: BLE001
        msg = exc.diag.message_primary if exc.diag else str(exc)
        if expect_error:
            print(f"[ok]   {label} (erro esperado: {msg})")
            return None
        fails += 1
        print(f"[FALHA] {label}: {msg}")
        ctx = (exc.diag.context or "") if exc.diag else ""
        if ctx:
            print("        contexto:", ctx.strip().splitlines()[0][:120])
        return None


def main() -> int:
    subprocess.run(["bash", str(ROOT / "db" / "build-supabase-setup.sh")], check=True, capture_output=True)
    setup = SETUP.read_text()
    # adaptação só para o Postgres local (sem as extensões contrib, que o Supabase tem)
    setup = re.sub(r"create extension if not exists (pgcrypto|citext);", "-- extensão removida no teste", setup, flags=re.I)
    setup = re.sub(r"\bcitext\b", "text", setup)

    db = pgserver.get_server(pathlib.Path("/tmp/pgdata"), cleanup_mode=None)
    with psycopg.connect(db.get_uri(), autocommit=True) as conn:
        cur = conn.cursor()
        run(cur, "stubs do Supabase", STUB)
        run(cur, "01-supabase-setup.sql (1ª execução)", setup)
        run(cur, "01-supabase-setup.sql (2ª execução / idempotência)", setup)
        run(cur, "usuário auth do master", f"insert into auth.users (email) values ('{MASTER_EMAIL}') on conflict (email) do nothing")
        run(cur, "02-primeiro-acesso.sql", PRIMEIRO.read_text())

        cur.execute(f"select id from auth.users where email='{MASTER_EMAIL}'")
        uid = cur.fetchone()[0]
        run(cur, "simula JWT do ADM Master",
            f"create or replace function auth.uid() returns uuid language sql stable as $$ select '{uid}'::uuid $$")

        rows = run(cur, "bootstrap_state", f"select bootstrap_state({CHURCH})::text", show=True)
        if rows and rows[0][0]:
            state = json.loads(rows[0][0])
            print(f"        {len(state.get('departments', []))} departamentos · "
                  f"{len(state.get('events', []))} eventos · {len(state.get('templates', []))} templates · "
                  f"{len(state.get('volunteers', []))} voluntários · {len(rows[0][0])} chars")

        run(cur, "sync_access_requests", f"select sync_access_requests({CHURCH})::text", show=True)
        run(cur, "upsert do app (version 1)",
            f"insert into church_state (church_id, data, version) values ({CHURCH}, bootstrap_state({CHURCH}), 1) "
            f"on conflict (church_id) do nothing")
        run(cur, "save_state (version 1)", f"select save_state({CHURCH}, bootstrap_state({CHURCH}), 1)", show=True)
        run(cur, "save_state com versão antiga", f"select save_state({CHURCH}, '{{}}'::jsonb, 1)", expect_error=True)
        run(cur, "request_access (visitante)",
            f"select request_access({CHURCH}, 'Teste', 'teste@exemplo.com', '81999990000', null, 'quero servir')::text")
        run(cur, "sync_access_requests (com pedido)", f"select sync_access_requests({CHURCH})::text", show=True)

        # ---- fila de WhatsApp + links com token -------------------------------
        run(cur, "whatsapp: preparar vaga",
            f"""with v as (
                  insert into volunteers (church_id, name, phone, status, joined_at)
                  values ({CHURCH}, 'Teste Fila', '81999998888', 'active', now())
                  returning id
                )
                update event_slots s
                   set volunteer_id = (select id from v)
                 where s.id = (select id from event_slots
                                where church_id = {CHURCH} and volunteer_id is null
                                order by id limit 1)""")

        queue_row = run(cur, "whatsapp: enfileirar lembrete",
            f"""insert into notification_queue
                  (church_id, volunteer_id, event_id, slot_id, kind, recipient_name,
                   recipient_phone, message_body, dedupe_key)
                select {CHURCH}, s.volunteer_id, s.event_id, s.id, 'reminder', 'Teste Fila',
                       '81999998888', 'mensagem de teste', 'reminder:d1:teste'
                  from event_slots s
                 where s.church_id = {CHURCH} and s.volunteer_id is not null
                 order by s.id limit 1
                returning id, action_token""", show=True)

        run(cur, "whatsapp: dedupe impede duplicata",
            f"""insert into notification_queue
                  (church_id, recipient_phone, message_body, dedupe_key)
                values ({CHURCH}, '81999998888', 'duplicada', 'reminder:d1:teste')""",
            expect_error=True)

        run(cur, "whatsapp: claim_notifications (1ª)", "select id, status, attempts from claim_notifications(5)", show=True)
        run(cur, "whatsapp: claim vazio na 2ª", "select count(*) from claim_notifications(5) where status = 'processing'")
        run(cur, "whatsapp: marcar como enviada",
            "update notification_queue set status = 'sent', sent_at = now() where status = 'processing'")

        if queue_row:
            token = queue_row[0][1]
            run(cur, "whatsapp: wa_token_info", f"select wa_token_info('{token}')->>'volunteerName'", show=True)
            run(cur, "whatsapp: wa_token_confirm", f"select wa_token_confirm('{token}')->>'action'", show=True)
            run(cur, "whatsapp: slot ficou confirmed",
                f"""select count(*) from event_slots s
                      join notification_queue q on q.slot_id = s.id
                     where q.action_token = '{token}' and s.status = 'confirmed'""", show=True)
            run(cur, "whatsapp: wa_token_swap", f"select wa_token_swap('{token}', 'teste')->>'action'", show=True)
            run(cur, "whatsapp: swap criada",
                f"""select count(*) from swaps sw
                      join notification_queue q on q.slot_id = sw.slot_id
                     where q.action_token = '{token}' and sw.status = 'open'""", show=True)
            run(cur, "whatsapp: token inexistente",
                "select wa_token_info('nao-existe')->>'ok'", show=True)

            # conversas dentro do app (chat_messages)
            run(cur, "whatsapp: gravar conversa recebida",
                f"""insert into chat_messages (church_id, jid, phone, direction, body, push_name, wa_id)
                    select church_id, '5581999998888@s.whatsapp.net', '5581999998888', 'in',
                           'Bom dia!', 'Ana', 'WA-1' from notification_queue limit 1""")
            run(cur, "whatsapp: conversa visível para o ADM",
                "select count(*) from chat_messages where wa_id = 'WA-1'", show=True)
            run(cur, "whatsapp: wa_id único impede duplicata",
                """do $$ begin
                     insert into chat_messages (church_id, jid, phone, direction, body, wa_id)
                     select church_id, '5581999998888@s.whatsapp.net', '5581999998888', 'in', 'de novo', 'WA-1'
                       from chat_messages limit 1;
                     raise exception 'deveria ter barrado';
                   exception when unique_violation then
                     raise notice 'ok: duplicata barrada';
                   end $$""")
        else:
            print("[FALHA] whatsapp: não foi possível criar a mensagem de teste")

    print("\nRESULTADO:", "tudo ok" if fails == 0 else f"{fails} falha(s)")
    return 0 if fails == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
