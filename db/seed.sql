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
