-- Stub do schema `auth` do Supabase para rodar o schema em Postgres puro.
-- Em Supabase este arquivo NÃO é necessário (o schema já existe).
create schema if not exists auth;

create or replace function auth.uid() returns uuid
language sql stable as $$ select null::uuid $$;
