-- ============================================================================
-- RESETAR A SENHA DE UM USUÁRIO (Supabase → SQL Editor → New query → Run)
-- ----------------------------------------------------------------------------
-- Use quando o login responde "E-mail ou senha incorretos" e você não tem
-- certeza da senha, ou quando a conta não está confirmada.
--
-- 1) Troque o e-mail e a senha nas duas primeiras linhas do bloco.
-- 2) Rode o arquivo inteiro.
-- 3) A última consulta mostra se a conta ficou confirmada.
--
-- Isto mexe só na conta de login (auth.users). Não cria nem apaga vínculo de
-- igreja: para isso use db/primeiro-acesso.sql depois.
-- ============================================================================

do $$
declare
  v_email  text := 've445360@gmail.com';
  v_senha  text := 'Mepb#2027';        -- <- troque por uma senha forte (mín. 6)
  v_user   uuid;
  v_crypto text;                        -- schema onde o pgcrypto foi instalado
  v_confirmada boolean;
begin
  if length(v_senha) < 6 then
    raise exception 'a senha precisa de pelo menos 6 caracteres';
  end if;

  select id into v_user from auth.users where lower(email) = lower(v_email) limit 1;
  if v_user is null then
    raise exception 'usuário % não existe em Authentication → Users. Crie com Add user (Auto Confirm) e rode de novo.', v_email;
  end if;

  -- o pgcrypto pode estar em public ou em extensions, dependendo do projeto
  select n.nspname into v_crypto
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where p.proname = 'crypt' and p.pronargs = 2
   order by (n.nspname = 'extensions') desc, n.nspname
   limit 1;

  if v_crypto is null then
    execute 'create extension if not exists pgcrypto';
    v_crypto := 'public';
  end if;

  execute format(
    'update auth.users set encrypted_password = %I.crypt($1, %I.gen_salt(''bf'')), '
    'email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() '
    'where id = $2', v_crypto, v_crypto)
  using v_senha, v_user;

  select email_confirmed_at is not null into v_confirmada from auth.users where id = v_user;

  raise notice 'senha redefinida para % (confirmado: %) — já pode entrar no app.', v_email, v_confirmada;
end
$$;

-- conferência: estado da conta
select email,
       email_confirmed_at is not null as confirmado,
       updated_at
  from auth.users
 where lower(email) = lower('ve445360@gmail.com');
