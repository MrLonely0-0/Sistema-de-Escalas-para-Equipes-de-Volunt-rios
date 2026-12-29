-- ============================================================================
-- PRIMEIRO ACESSO — cria o ADM Master da igreja
-- ----------------------------------------------------------------------------
-- Ordem:
--   1) SQL Editor → rode db/supabase-setup.sql (schema + seed)
--   2) Authentication → Users → Add user
--        e-mail: ve445360@gmail.com
--        senha:  a que você definiu (troque no app depois, em Minha conta)
--        marque "Auto Confirm User" (sem isso o login falha até confirmar)
--   3) SQL Editor → rode ESTE arquivo
--
-- Pode rodar de novo depois: ele só atualiza o vínculo, sem duplicar nada.
-- Troque o e-mail abaixo se um dia o acesso mudar de dono.
-- ============================================================================

do $$
declare
  v_email  text := 've445360@gmail.com';
  v_nome   text := 'Vinícius Emanuel';
  v_church uuid;
  v_user   uuid;
  v_vol    uuid;
begin
  select id into v_church from churches where slug = 'mepb';
  if v_church is null then
    raise exception 'Igreja com slug "mepb" não existe. Rode db/supabase-setup.sql antes.';
  end if;

  select id into v_user from auth.users where lower(email) = lower(v_email) limit 1;
  if v_user is null then
    raise exception 'Crie o usuário % em Authentication → Users → Add user (Auto Confirm) e rode de novo.', v_email;
  end if;

  select id into v_vol
    from volunteers
   where church_id = v_church and lower(email::text) = lower(v_email)
   limit 1;

  if v_vol is null then
    insert into volunteers (church_id, user_id, name, email, status, joined_at, avatar_color, city)
    values (v_church, v_user, v_nome, v_email, 'active', now(), '#0A4E50', 'Recife · PE')
    returning id into v_vol;
  else
    update volunteers
       set user_id = v_user,
           status = 'active',
           name = v_nome
     where id = v_vol;
  end if;

  insert into memberships (church_id, user_id, volunteer_id, role)
  values (v_church, v_user, v_vol, 'master')
  on conflict (church_id, user_id)
  do update set role = 'master', volunteer_id = excluded.volunteer_id, active = true;

  raise notice 'Pronto: % é ADM Master (volunteer %, igreja %)', v_email, v_vol, v_church;
end
$$;

-- conferência
select m.role, v.name, v.email, c.name as igreja
  from memberships m
  join volunteers v on v.id = m.volunteer_id
  join churches c on c.id = m.church_id
 where m.role = 'master';
