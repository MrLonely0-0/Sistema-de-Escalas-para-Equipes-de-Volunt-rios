import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Cake,
  CalendarCheck2,
  CheckCircle2,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  UserRound,
  Users,
  AlertTriangle,
  HeartPulse,
  FileCheck2,
} from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { isValidPhone, messageGeneric, openWhatsApp } from '../lib/whatsapp';
import { loadOf } from '../lib/scheduler';
import { Avatar, Btn, Card, Chip, EmptyState, Field, Modal, ProgressBar, SectionTitle, StatCard, StatusBadge, Tabs } from '../components/ui';
import { PhotoPicker } from '../components/PhotoPicker';
import { TrendChart, MoodDots, RankBars } from '../components/ui/charts';
import { ageOf, formatDate, formatDateLong, formatRange, initials, monthKey, relativeTime, todayISO } from '../lib/utils';

export const VolunteerProfile: React.FC = () => {
  const { volunteerId } = useParams();
  const nav = useNavigate();
  const { db, role, me, updateVolunteer, toggleTag, notify } = useApp();
  const look = useLookups();
  const isManager = role === 'admin' || role === 'leader';
  const vol = db.volunteers.find((v) => v.id === volunteerId);
  const [tab, setTab] = useState('profile');
  const [editOpen, setEditOpen] = useState(false);

  const [draft, setDraft] = useState({
    name: '',
    email: '',
    phone: '',
    birthDate: '',
    cellGroup: '',
    notes: '',
    city: '',
  });

  if (!vol) {
    return (
      <Card>
        <EmptyState icon={<UserRound size={24} />} title="Voluntário não encontrado" action={<Btn onClick={() => nav('/app/voluntarios')}>Ver lista</Btn>} />
      </Card>
    );
  }

  const load = loadOf(db, monthKey(todayISO()));
  const myAssignments = db.events
    .flatMap((e) => e.slots.filter((s) => s.volunteerId === vol.id).map((s) => ({ event: e, slot: s })))
    .sort((a, b) => b.event.date.localeCompare(a.event.date));
  const upcoming = myAssignments.filter((a) => a.event.date >= todayISO()).reverse();
  const past = myAssignments.filter((a) => a.event.date < todayISO());

  const moodData = vol.moodHistory.slice(-6).map((m) => m.score);
  const lowMood = vol.moodHistory.slice(-2).every((m) => m.score <= 2) && vol.moodHistory.length >= 2;

  const ranking = [...db.volunteers].filter((v) => v.status === 'active').sort((a, b) => b.points - a.points);
  const myRank = ranking.findIndex((v) => v.id === vol.id) + 1;

  const openEdit = () => {
    setDraft({
      name: vol.name,
      email: vol.email,
      phone: vol.phone,
      birthDate: vol.birthDate,
      cellGroup: vol.cellGroup,
      notes: vol.notes,
      city: vol.city,
    });
    setEditOpen(true);
  };

  return (
    <>
      <button className="btn btn-ghost btn-sm" onClick={() => nav('/app/voluntarios')} style={{ marginBottom: 12 }}>
        <ArrowLeft size={15} /> Voluntários
      </button>

      <Card pad style={{ background: 'var(--grad-mesh), var(--surface)', marginBottom: 18 }}>
        <div className="row between wrap gap-16">
          <div className="row gap-16" style={{ minWidth: 260 }}>
            <PhotoPicker volunteer={vol} size={76} canEdit={isManager || me?.id === vol.id} />
            <div>
              <div className="row gap-8 wrap">
                <h1 style={{ fontSize: 24 }}>{vol.name}</h1>
                <StatusBadge status={vol.status} />
              </div>
              <div className="row gap-8 wrap mt-8">
                {vol.departmentIds.map((d) => (
                  <span key={d} className="chip sm" style={{ background: look.dep(d)?.color + '16', color: look.dep(d)?.color }}>
                    {look.dep(d)?.name}
                  </span>
                ))}
                {vol.roles.slice(0, 1).map((r) => (
                  <Chip key={r.roleId} size="sm" tone="lilac">
                    {look.role(r.roleId)?.name}
                  </Chip>
                ))}
              </div>
              <div className="row gap-12 wrap mt-12 tiny" style={{ fontWeight: 550 }}>
                <span className="row gap-4">
                  <Mail size={12} /> {vol.email}
                </span>
                <span className="row gap-4">
                  <Phone size={12} /> {vol.phone}
                </span>
                <span className="row gap-4">
                  <MapPin size={12} /> {vol.city}
                </span>
              </div>
            </div>
          </div>
          <div className="col gap-8" style={{ alignItems: 'flex-end' }}>
            <div className="row gap-8 wrap">
              {isManager && (
                <Btn variant="outline" icon={<Pencil size={15} />} onClick={openEdit}>
                  Editar
                </Btn>
              )}
              <Btn
                variant="primary"
                icon={<MessageCircle size={15} />}
                onClick={() =>
                  isValidPhone(vol.phone)
                    ? openWhatsApp(
                        vol.phone,
                        messageGeneric(
                          vol.name,
                          `Passando para lembrar do seu próximo culto e confirmar sua disponibilidade no app. Qualquer coisa, me chama por aqui!`,
                          db.settings,
                        ),
                      )
                    : notify('Este voluntário não tem WhatsApp cadastrado', 'danger')
                }
              >
                Mensagem
              </Btn>
            </div>
            <div className="row gap-6">
              <Chip tone="gold" size="sm">
                <Star size={12} /> {vol.points} pts
              </Chip>
              <Chip tone="mint" size="sm">
                <CalendarCheck2 size={12} /> {load[vol.id] || 0} escalas no mês
              </Chip>
            </div>
          </div>
        </div>
      </Card>

      <Tabs
        tabs={[
          { id: 'profile', label: 'Perfil', icon: <UserRound size={15} /> },
          { id: 'schedules', label: 'Escalas', icon: <CalendarCheck2 size={15} />, count: myAssignments.length },
          { id: 'care', label: 'Cuidado', icon: <HeartPulse size={15} /> },
          { id: 'engagement', label: 'Engajamento', icon: <Trophy size={15} /> },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'profile' && (
        <div className="grid side mt-20">
          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Dados pessoais" />
              <div className="grid c2" style={{ gap: 14 }}>
                {[
                  ['Nome completo', vol.name],
                  ['E-mail', vol.email],
                  ['WhatsApp', vol.phone],
                  ['Nascimento', `${formatDate(vol.birthDate)} (${ageOf(vol.birthDate)} anos)`],
                  ['Cidade', vol.city],
                  ['Célula', vol.cellGroup || '—'],
                  ['Membro batizado', vol.baptized ? 'Sim' : 'Em processo'],
                  ['Membro desde', vol.memberSince ? formatDate(vol.memberSince + '-01', { year: true }) : '—'],
                  ['No ministério desde', formatDate(vol.joinedAt)],
                  ['Última disponibilidade', vol.availabilitySubmittedAt ? relativeTime(vol.availabilitySubmittedAt) : 'Nunca enviou'],
                ].map(([l, v]) => (
                  <div key={l}>
                    <div className="tiny" style={{ fontWeight: 600 }}>
                      {l}
                    </div>
                    <div className="strong mt-4" style={{ fontSize: 13 }}>
                      {v}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card pad>
              <SectionTitle title="Aptidões por função" sub="Níveis avaliados pela liderança" />
              <div className="col gap-12">
                {vol.roles.map((r) => {
                  const roleInfo = look.role(r.roleId);
                  return (
                    <div key={r.roleId}>
                      <div className="row between mb-8">
                        <div className="row gap-6">
                          <span style={{ width: 7, height: 7, borderRadius: 8, background: roleInfo?.color }} />
                          <span className="strong" style={{ fontSize: 12.5 }}>
                            {roleInfo?.name}
                          </span>
                          <span className="tiny" style={{ fontWeight: 500 }}>
                            {look.dep(roleInfo?.departmentId)?.name}
                          </span>
                        </div>
                        <span className="tiny strong">{['', 'básico', 'em treino', 'apto', 'experiente', 'referência'][r.level]}</span>
                      </div>
                      <ProgressBar value={(r.level / 5) * 100} height={5} />
                    </div>
                  );
                })}
                {!vol.roles.length && <span className="tiny">Nenhuma função aprovada ainda.</span>}
              </div>
            </Card>

            <Card pad>
              <SectionTitle title="Tags" sub={isManager ? 'Clique para aplicar ou remover' : undefined} />
              <div className="row wrap gap-6">
                {db.tags.map((t) => {
                  const on = vol.tagIds.includes(t.id);
                  if (!isManager && !on) return null;
                  return (
                    <button
                      key={t.id}
                      disabled={!isManager}
                      onClick={() => toggleTag(vol.id, t.id)}
                      className="chip"
                      style={{
                        cursor: isManager ? 'pointer' : 'default',
                        background: on ? t.color : 'var(--surface-2)',
                        color: on ? '#fff' : 'var(--muted)',
                        border: on ? 'none' : '1px dashed var(--line-strong)',
                      }}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </Card>
          </div>

          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Documentos e consentimentos" />
              <div className="col gap-12">
                <div className="row gap-10">
                  <span className="stat-icon" style={{ width: 32, height: 32, marginBottom: 0, background: vol.termAcceptedAt ? 'var(--mint)' : 'var(--gold)', color: vol.termAcceptedAt ? 'var(--mint-ink)' : 'var(--gold-ink)', borderRadius: 10 }}>
                    <FileCheck2 size={15} />
                  </span>
                  <div className="grow">
                    <div className="strong" style={{ fontSize: 12.5 }}>
                      Termo de voluntariado
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {vol.termAcceptedAt ? `Aceito em ${new Date(vol.termAcceptedAt).toLocaleDateString('pt-BR')}` : 'Pendente de aceite'}
                    </div>
                  </div>
                  {vol.termAcceptedAt && <CheckCircle2 size={16} style={{ color: 'var(--success)' }} />}
                </div>
                <div className="row gap-10">
                  <span className="stat-icon" style={{ width: 32, height: 32, marginBottom: 0, background: vol.lgpdAcceptedAt ? 'var(--mint)' : 'var(--gold)', color: vol.lgpdAcceptedAt ? 'var(--mint-ink)' : 'var(--gold-ink)', borderRadius: 10 }}>
                    <ShieldCheck size={15} />
                  </span>
                  <div className="grow">
                    <div className="strong" style={{ fontSize: 12.5 }}>
                      Consentimento LGPD
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {vol.lgpdAcceptedAt ? `Registrado em ${new Date(vol.lgpdAcceptedAt).toLocaleDateString('pt-BR')}` : 'Não registrado'}
                    </div>
                  </div>
                  {vol.lgpdAcceptedAt && <CheckCircle2 size={16} style={{ color: 'var(--success)' }} />}
                </div>
              </div>
            </Card>

            <Card pad>
              <SectionTitle title="Times e equipes" />
              {vol.teamIds.length ? (
                <div className="col gap-8">
                  {vol.teamIds.map((id) => {
                    const team = db.teams.find((t) => t.id === id);
                    return (
                      <div className="row between" key={id} style={{ fontSize: 12.5 }}>
                        <span className="row gap-6">
                          <Users size={14} style={{ color: 'var(--primary)' }} /> {team?.name}
                        </span>
                        <span className="tiny" style={{ fontWeight: 500 }}>
                          {team?.memberIds.length} pessoas
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <span className="tiny">Ainda não faz parte de um time fechado.</span>
              )}
            </Card>

            <Card pad>
              <SectionTitle title="Resumo" />
              <RankBars
                items={[
                  { label: 'Pontualidade', value: Math.max(0, 100 - vol.absences * 18), color: 'var(--success)' },
                  { label: 'Engajamento', value: Math.min(100, Math.round((vol.points / 900) * 100)), color: 'var(--primary)' },
                  { label: 'Trocas cobertas', value: Math.min(100, vol.swapsCovered * 14), color: 'var(--accent)' },
                ]}
                suffix="%"
              />
            </Card>
          </div>
        </div>
      )}

      {tab === 'schedules' && (
        <div className="grid side mt-20">
          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Próximas escalas" sub={`${upcoming.length} agendadas`} />
              {upcoming.length === 0 ? (
                <EmptyState icon={<CalendarCheck2 size={22} />} title="Nenhuma escala futura" />
              ) : (
                <div className="col gap-8">
                  {upcoming.map(({ event, slot }) => (
                    <div className="song-row" key={slot.id} style={{ marginBottom: 0 }}>
                      <div
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 12,
                          background: 'var(--primary-050)',
                          color: 'var(--primary-700)',
                          display: 'grid',
                          placeItems: 'center',
                          textAlign: 'center',
                          flex: 'none',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1 }}>{Number(event.date.slice(8, 10))}</div>
                          <div style={{ fontSize: 8, fontWeight: 750, textTransform: 'uppercase' }}>{formatDateLong(event.date).split(' ')[1]}</div>
                        </div>
                      </div>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="strong truncate" style={{ fontSize: 12.5 }}>
                          {event.title}
                        </div>
                        <div className="tiny" style={{ fontWeight: 500 }}>
                          {look.role(slot.roleId)?.name} · {formatRange(event.startTime, event.endTime)}
                        </div>
                      </div>
                      <StatusBadge status={slot.status} />
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card pad>
              <SectionTitle title="Histórico" sub="Últimos serviços registrados" />
              <div className="col gap-6">
                {past.slice(0, 8).map(({ event, slot }) => (
                  <div className="row between" key={slot.id} style={{ fontSize: 12.5, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                    <div>
                      <div className="strong">{event.title}</div>
                      <div className="tiny" style={{ fontWeight: 500 }}>
                        {formatDate(event.date, { weekday: true })} · {look.role(slot.roleId)?.name}
                      </div>
                    </div>
                    <StatusBadge status={slot.status} />
                  </div>
                ))}
                {!past.length && <span className="tiny">Nenhum histórico ainda.</span>}
              </div>
            </Card>
          </div>

          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Assiduidade" />
              <div className="row gap-16">
                <div>
                  <div className="stat-value" style={{ fontSize: 24, color: 'var(--success)' }}>
                    {vol.checkIns}
                  </div>
                  <div className="tiny" style={{ fontWeight: 600 }}>
                    presenças
                  </div>
                </div>
                <div>
                  <div className="stat-value" style={{ fontSize: 24, color: 'var(--danger)' }}>
                    {vol.absences}
                  </div>
                  <div className="tiny" style={{ fontWeight: 600 }}>
                    faltas
                  </div>
                </div>
                <div>
                  <div className="stat-value" style={{ fontSize: 24 }}>
                    {Math.round((vol.checkIns / Math.max(1, vol.checkIns + vol.absences)) * 100)}%
                  </div>
                  <div className="tiny" style={{ fontWeight: 600 }}>
                    pontualidade
                  </div>
                </div>
              </div>
            </Card>
            <Card pad>
              <SectionTitle title="Preferências" />
              <div className="col gap-8">
                <div className="row between" style={{ fontSize: 12.5 }}>
                  <span className="muted">Funções aprovadas</span>
                  <span className="strong">{vol.roles.length}</span>
                </div>
                <div className="row between" style={{ fontSize: 12.5 }}>
                  <span className="muted">Ministérios</span>
                  <span className="strong">{vol.departmentIds.length}</span>
                </div>
                <div className="row between" style={{ fontSize: 12.5 }}>
                  <span className="muted">Escalas no mês</span>
                  <span className="strong">{load[vol.id] || 0}</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'care' && (
        <div className="grid side mt-20">
          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Como se sente no serviço" sub="Registros do felicitômetro" action={<Chip tone={lowMood ? 'rose' : 'mint'} size="sm">{lowMood ? 'atenção' : 'saudável'}</Chip>} />
              {vol.moodHistory.length ? (
                <>
                  <TrendChart data={moodData} height={130} color={lowMood ? '#D94550' : '#16976B'} showGrid />
                  <div className="row between mt-4">
                    {vol.moodHistory.slice(-6).map((m) => (
                      <span key={m.id} className="tiny" style={{ fontSize: 10, fontWeight: 500 }}>
                        {formatDateLong(m.date)}
                      </span>
                    ))}
                  </div>
                  <div className="col gap-8 mt-16">
                    {[...vol.moodHistory].reverse().slice(0, 4).map((m) => (
                      <div className="row between" key={m.id} style={{ fontSize: 12.5, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                        <div>
                          <div className="strong">{formatDate(m.date, { weekday: true })}</div>
                          {m.note && <div className="tiny" style={{ fontWeight: 500 }}>“{m.note}”</div>}
                        </div>
                        <MoodDots score={m.score} />
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <EmptyState icon={<HeartPulse size={22} />} title="Sem registros ainda" description="O voluntário será convidado a responder no próximo ciclo." />
              )}
            </Card>
          </div>
          <div className="col gap-16">
            {lowMood && (
              <Card pad style={{ background: 'var(--rose)' }}>
                <div className="row gap-8 strong" style={{ color: 'var(--rose-ink)', fontSize: 12.5 }}>
                  <AlertTriangle size={15} /> Alerta de cuidado
                </div>
                <p style={{ color: 'var(--rose-ink)', fontSize: 12.5, marginTop: 6, lineHeight: 1.6 }}>
                  {vol.name.split(' ')[0]} registrou energia baixa nas duas últimas semanas. Considere uma conversa e
                  reduzir a carga no próximo mês.
                </p>
                <Btn variant="outline" size="sm" className="mt-12" onClick={() => notify('Conversa agendada com a liderança', 'success')}>
                  Agendar conversa
                </Btn>
              </Card>
            )}
            <Card pad>
              <SectionTitle title="Notas pastorais" />
              <textarea className="textarea" placeholder="Registre uma conversa, pedido de oração..." defaultValue={vol.notes} onBlur={(e) => updateVolunteer(vol.id, { notes: e.target.value })} />
              <div className="tiny mt-8" style={{ fontWeight: 500 }}>
                Visível apenas para líderes do ministério.
              </div>
            </Card>
            <Card pad>
              <SectionTitle title="Carga recente" />
              <p className="sub" style={{ fontSize: 12.5 }}>
                {load[vol.id] || 0} escalas neste mês. Recomendado no máximo 5 por mês para manter a saúde do voluntário.
              </p>
              <div className="mt-12">
                <ProgressBar value={((load[vol.id] || 0) / 5) * 100} tone={(load[vol.id] || 0) >= 5 ? 'rose' : 'mint'} />
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'engagement' && (
        <div className="grid side mt-20">
          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Conquistas e medalhas" />
              <div className="row wrap gap-8">
                {vol.medals.length ? (
                  vol.medals.map((m) => (
                    <Chip key={m} tone="gold" size="lg">
                      <Trophy size={14} /> {m}
                    </Chip>
                  ))
                ) : (
                  <span className="tiny">Nenhuma medalha ainda. Continue servindo!</span>
                )}
              </div>
              <div className="grid c3 mt-20" style={{ gap: 12 }}>
                <div className="card pad-sm" style={{ background: 'var(--surface-2)' }}>
                  <div className="strong" style={{ fontSize: 22 }}>
                    {vol.points}
                  </div>
                  <div className="tiny" style={{ fontWeight: 600 }}>
                    pontos totais
                  </div>
                </div>
                <div className="card pad-sm" style={{ background: 'var(--surface-2)' }}>
                  <div className="strong" style={{ fontSize: 22 }}>
                    #{myRank}
                  </div>
                  <div className="tiny" style={{ fontWeight: 600 }}>
                    no ranking
                  </div>
                </div>
                <div className="card pad-sm" style={{ background: 'var(--surface-2)' }}>
                  <div className="strong" style={{ fontSize: 22 }}>
                    {vol.swapsCovered}
                  </div>
                  <div className="tiny" style={{ fontWeight: 600 }}>
                    trocas cobertas
                  </div>
                </div>
              </div>
            </Card>
            <Card pad>
              <SectionTitle title="Como ganhar pontos" />
              <div className="col gap-8">
                {[
                  ['Enviar disponibilidade no prazo', 15],
                  ['Fazer check-in pontual', 10],
                  ['Cobrir troca de um colega', 40],
                  ['Servir 3 meses seguidos', 60],
                ].map(([t, p]) => (
                  <div className="row between" key={t as string} style={{ fontSize: 12.5 }}>
                    <span className="row gap-6">
                      <Sparkles size={13} style={{ color: 'var(--gold-ink)' }} /> {t}
                    </span>
                    <span className="strong" style={{ color: 'var(--gold-ink)' }}>
                      +{p}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
          <Card pad>
            <SectionTitle title="Ranking do mês" sub="Top voluntários por engajamento" />
            <div className="col gap-10">
              {ranking.slice(0, 8).map((v, i) => (
                <div className="row gap-10" key={v.id} style={{ background: v.id === vol.id ? 'var(--primary-050)' : undefined, borderRadius: 10, padding: v.id === vol.id ? 6 : 0 }}>
                  <span className="chip sm" style={{ width: 24, justifyContent: 'center', background: i < 3 ? 'var(--gold)' : 'var(--surface-3)', color: i < 3 ? 'var(--gold-ink)' : 'var(--muted)' }}>
                    {i + 1}
                  </span>
                  <Avatar name={v.name} color={v.avatarColor} size={26} />
                  <span className="grow truncate tiny strong">{v.name}</span>
                  <span className="tiny strong">{v.points}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Editar voluntário"
        footer={
          <>
            <Btn variant="ghost" onClick={() => setEditOpen(false)}>
              Cancelar
            </Btn>
            <Btn
              variant="primary"
              onClick={() => {
                updateVolunteer(vol.id, draft);
                setEditOpen(false);
              }}
            >
              Salvar
            </Btn>
          </>
        }
      >
        <div className="col gap-14" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Nome">
            <input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          <div className="grid c2" style={{ gap: 12 }}>
            <Field label="E-mail">
              <input className="input" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            </Field>
            <Field label="WhatsApp">
              <input className="input" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
            </Field>
            <Field label="Nascimento">
              <input className="input" type="date" value={draft.birthDate} onChange={(e) => setDraft({ ...draft, birthDate: e.target.value })} />
            </Field>
            <Field label="Cidade">
              <input className="input" value={draft.city} onChange={(e) => setDraft({ ...draft, city: e.target.value })} />
            </Field>
            <Field label="Célula">
              <input className="input" value={draft.cellGroup} onChange={(e) => setDraft({ ...draft, cellGroup: e.target.value })} />
            </Field>
          </div>
          <Field label="Notas pastorais">
            <textarea className="textarea" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </>
  );
};
