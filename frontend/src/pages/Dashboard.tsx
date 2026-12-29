import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Cake,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  HeartPulse,
  MessageCircle,
  PartyPopper,
  Repeat2,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Wand2,
  AlertTriangle,
  Clock3,
} from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { scheduleHealth, loadOf } from '../lib/scheduler';
import { Avatar, AvatarStack, Btn, Card, Chip, PageHead, ProgressBar, SectionTitle, StatCard, StatusBadge } from '../components/ui';
import { Donut, TrendChart, MoodDots } from '../components/ui/charts';
import {
  daysUntilBirthday,
  formatDateLong,
  formatRange,
  isBirthdayToday,
  monthKey,
  monthLabel,
  percent,
  relativeTime,
  todayISO,
} from '../lib/utils';

export const Dashboard: React.FC = () => {
  const { db, me, role } = useApp();
  const look = useLookups();
  const nav = useNavigate();
  const today = todayISO();
  const month = monthKey(today);
  const isManager = role === 'admin' || role === 'leader';

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  const upcoming = useMemo(
    () =>
      db.events
        .filter((e) => e.date >= today && e.status !== 'cancelled')
        .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
        .slice(0, 5),
    [db.events, today],
  );

  const health = scheduleHealth(db, month);
  const monthSlots = db.events.filter((e) => e.date.startsWith(month) && e.status !== 'cancelled').flatMap((e) => e.slots);
  const slotCounts = {
    checked: monthSlots.filter((s) => s.status === 'checked_in').length,
    confirmed: monthSlots.filter((s) => s.status === 'confirmed').length,
    assigned: monthSlots.filter((s) => s.status === 'assigned').length,
    open: monthSlots.filter((s) => s.status === 'open').length,
    absent: monthSlots.filter((s) => s.status === 'absent').length,
  };
  const pending = db.volunteers.filter((v) => v.status === 'pending');
  const openSwaps = db.swaps.filter((s) => s.status === 'open');
  const birthdays = db.volunteers
    .filter((v) => v.birthDate)
    .map((v) => ({ v, days: daysUntilBirthday(v.birthDate) }))
    .filter((b) => b.days <= 30)
    .sort((a, b) => a.days - b.days);

  const activeVols = db.volunteers.filter((v) => v.status === 'active');
  const availabilityOk = activeVols.filter((v) => v.availabilitySubmittedAt);
  const missingAvail = activeVols.filter((v) => !v.availabilitySubmittedAt);

  const careAlerts = activeVols.filter((v) => {
    const last = v.moodHistory.slice(-2);
    return last.length >= 2 && last.every((m) => m.score <= 2);
  });

  const myNext = useMemo(() => {
    if (!me) return null;
    for (const e of db.events.filter((ev) => ev.date >= today).sort((a, b) => a.date.localeCompare(b.date))) {
      const slot = e.slots.find((s) => s.volunteerId === me.id);
      if (slot) return { event: e, slot };
    }
    return null;
  }, [db.events, me, today]);

  const coverageSeries = [64, 72, 68, 81, 76, health.coverage || 82];

  if (!isManager) {
    /* ============ PAINEL DO VOLUNTÁRIO ============ */
    const myPoints = me?.points || 0;
    const nextBadge = Math.ceil((myPoints + 1) / 250) * 250;
    return (
      <>
        <PageHead
          eyebrow={formatDateLong(today)}
          title={`${greeting}, ${me?.name.split(' ')[0]}!`}
          subtitle="Que bom te ver por aqui. Veja sua próxima escala e cuide da sua disponibilidade."
        />
        <div className="grid c4">
          <StatCard label="Pontos de engajamento" value={myPoints} icon={<Star size={19} />} tone="gold" hint={`${nextBadge - myPoints} pontos para a próxima medalha`} />
          <StatCard label="Serviços no ano" value={me?.checkIns || 0} icon={<CheckCircle2 size={19} />} tone="mint" trend={{ value: '3 a mais que no ano passado', up: true }} />
          <StatCard label="Trocas cobertas" value={me?.swapsCovered || 0} icon={<Repeat2 size={19} />} tone="lilac" hint="Obrigado por ajudar a equipe!" />
          <StatCard
            label="Disponibilidade"
            value={me?.availabilitySubmittedAt ? 'Enviada' : 'Pendente'}
            icon={<CalendarDays size={19} />}
            tone={me?.availabilitySubmittedAt ? 'mint' : 'peach'}
            onClick={() => nav('/app/disponibilidade')}
          />
        </div>

        <div className="grid side mt-20">
          <div className="col gap-20">
            <Card pad>
              <SectionTitle
                title="Minha próxima escala"
                action={<Btn size="sm" variant="ghost" onClick={() => nav('/app/minha-agenda')} iconRight={<ChevronRight size={15} />}>Ver agenda</Btn>}
              />
              {myNext ? (
                <div style={{ background: 'var(--surface-2)', borderRadius: 18, padding: 18, border: '1px solid var(--line)' }}>
                  <div className="row between wrap gap-12">
                    <div className="row gap-12">
                      <div
                        style={{
                          width: 58,
                          height: 58,
                          borderRadius: 16,
                          background: 'var(--primary-050)',
                          color: 'var(--primary-700)',
                          display: 'grid',
                          placeItems: 'center',
                          textAlign: 'center',
                          flex: 'none',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 20, fontWeight: 800, lineHeight: 1 }}>
                            {Number(myNext.event.date.slice(8, 10))}
                          </div>
                          <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>
                            {formatDateLong(myNext.event.date).split(' ')[1]}
                          </div>
                        </div>
                      </div>
                      <div>
                        <div className="strong" style={{ fontSize: 15 }}>
                          {myNext.event.title}
                        </div>
                        <div className="sub" style={{ fontSize: 12.5 }}>
                          {formatDateLong(myNext.event.date)} · {formatRange(myNext.event.startTime, myNext.event.endTime)}
                        </div>
                        <div className="row gap-6 mt-8">
                          <Chip tone="lilac" size="sm">
                            {look.role(myNext.slot.roleId)?.name}
                          </Chip>
                          <StatusBadge status={myNext.slot.status} />
                        </div>
                      </div>
                    </div>
                    <Btn variant="primary" onClick={() => nav(`/app/eventos/${myNext.event.id}`)}>
                      Ver detalhes <ArrowRight size={15} />
                    </Btn>
                  </div>
                  {myNext.event.runSheet.length > 0 && (
                    <div className="mt-16" style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
                      <div className="tiny strong" style={{ color: 'var(--ink)', marginBottom: 8 }}>
                        Ordem do culto
                      </div>
                      {myNext.event.runSheet.slice(0, 4).map((r) => (
                        <div className="row between" key={r.id} style={{ fontSize: 12, padding: '4px 0', color: 'var(--ink-2)' }}>
                          <span className="row gap-8">
                            <span className="mono" style={{ color: 'var(--muted)', fontWeight: 600 }}>
                              {r.time}
                            </span>
                            {r.title}
                          </span>
                          <span className="tiny" style={{ fontWeight: 500 }}>
                            {r.owner}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="empty">
                  <CalendarDays size={22} />
                  <strong>Nenhuma escala futura</strong>
                  <span>Envie sua disponibilidade para entrar nas próximas escalas.</span>
                  <Btn variant="soft" size="sm" onClick={() => nav('/app/disponibilidade')}>
                    Informar disponibilidade
                  </Btn>
                </div>
              )}
            </Card>

            <Card pad>
              <SectionTitle title="Trocas abertas para você" sub="Vagas que combinam com suas funções e horários" />
              {openSwaps.filter((s) => s.candidates.includes(me?.id || '')).length === 0 ? (
                <div className="row gap-10" style={{ padding: '10px 0', color: 'var(--muted)', fontSize: 13 }}>
                  <CheckCircle2 size={17} style={{ color: 'var(--success)' }} />
                  Nenhuma troca compatível no momento. Tudo em ordem!
                </div>
              ) : (
                <div className="list">
                  {openSwaps
                    .filter((s) => s.candidates.includes(me?.id || ''))
                    .map((s) => {
                      const evt = db.events.find((e) => e.id === s.eventId);
                      const requester = db.volunteers.find((v) => v.id === s.requesterId);
                      return (
                        <div className="list-row" key={s.id}>
                          <Avatar name={requester?.name || ''} color={requester?.avatarColor} size={34} />
                          <div className="grow" style={{ minWidth: 0 }}>
                            <div className="strong" style={{ fontSize: 13 }}>
                              {look.role(s.roleId)?.name} · {evt?.title}
                            </div>
                            <div className="tiny" style={{ fontWeight: 500 }}>
                              {evt && formatDateLong(evt.date)} · {requester?.name} precisa de ajuda
                            </div>
                          </div>
                          <Btn size="sm" variant="accent" onClick={() => nav('/app/trocas')}>
                            Cobrir
                          </Btn>
                        </div>
                      );
                    })}
                </div>
              )}
            </Card>
          </div>

          <div className="col gap-20">
            <Card pad style={{ background: 'var(--grad-mesh), var(--surface)' }}>
              <div className="row between">
                <div>
                  <div className="eyebrow">Cuidado</div>
                  <h3 className="h3 mt-4">Como você está hoje?</h3>
                </div>
                <HeartPulse size={20} style={{ color: 'var(--accent)' }} />
              </div>
              <p className="sub mt-8" style={{ fontSize: 12.5 }}>
                Leva 10 segundos. Sua liderança usa isso para cuidar melhor de você.
              </p>
              <div className="row gap-8 mt-16">
                {['😖', '😕', '😐', '🙂', '😄'].map((f, i) => (
                  <button
                    key={i}
                    className="btn"
                    style={{ flex: 1, height: 46, fontSize: 20, background: 'var(--surface)', border: '1px solid var(--line)' }}
                    onClick={() => nav('/app/cuidado')}
                    aria-label={`Nota ${i + 1}`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              {me?.moodHistory.length ? (
                <div className="row between mt-16">
                  <span className="tiny" style={{ fontWeight: 500 }}>
                    Último registro
                  </span>
                  <MoodDots score={me.moodHistory[me.moodHistory.length - 1].score} />
                </div>
              ) : null}
            </Card>

            <Card pad>
              <SectionTitle title="Minhas medalhas" />
              <div className="row wrap gap-8">
                {(me?.medals.length ? me.medals : ['Nenhuma ainda']).map((m) => (
                  <Chip key={m} tone={m === 'Nenhuma ainda' ? undefined : 'gold'} size="sm">
                    <Star size={12} /> {m}
                  </Chip>
                ))}
              </div>
              <div className="mt-16">
                <div className="row between mb-8">
                  <span className="tiny strong" style={{ color: 'var(--ink)' }}>
                    Próxima medalha
                  </span>
                  <span className="tiny" style={{ fontWeight: 500 }}>
                    {myPoints}/{nextBadge} pts
                  </span>
                </div>
                <ProgressBar value={(myPoints / nextBadge) * 100} tone="accent" />
              </div>
              <Btn variant="ghost" size="sm" block className="mt-12" onClick={() => nav('/app/engajamento')} iconRight={<ChevronRight size={14} />}>
                Ver ranking da equipe
              </Btn>
            </Card>

            <Card pad>
              <SectionTitle title="Aniversariantes" action={<Btn variant="ghost" size="xs" onClick={() => nav('/app/aniversariantes')}>Ver todos</Btn>} />
              <div className="col gap-10">
                {birthdays.slice(0, 4).map(({ v, days }) => (
                  <div className="row gap-10" key={v.id}>
                    <Avatar name={v.name} color={v.avatarColor} size={32} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="strong truncate" style={{ fontSize: 12.5 }}>
                        {v.name}
                      </div>
                      <div className="tiny" style={{ fontWeight: 500 }}>
                        {days === 0 ? 'Hoje! 🎉' : `em ${days} dias`}
                      </div>
                    </div>
                    <Cake size={15} style={{ color: 'var(--accent)' }} />
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </>
    );
  }

  /* ============ PAINEL DA LIDERANÇA ============ */
  return (
    <>
      <PageHead
        eyebrow={`${formatDateLong(today)} · ${monthLabel(month)}`}
        title={`${greeting}, ${me?.name.split(' ')[0]} 👋`}
        subtitle="Sua equipe está organizada. Aqui está o que precisa da sua atenção hoje."
      >
        <Btn variant="outline" icon={<CalendarPlus size={16} />} onClick={() => nav('/app/eventos')}>
          Novo evento
        </Btn>
        <Btn variant="primary" icon={<Wand2 size={16} />} onClick={() => nav('/app/escalas')}>
          Gerar escalas
        </Btn>
      </PageHead>

      <div className="grid c4">
        <StatCard
          label="Cultos neste mês"
          value={health.events}
          icon={<CalendarDays size={19} />}
          tone="lilac"
          trend={{ value: `${upcoming.length} nos próximos dias`, up: true }}
          onClick={() => nav('/app/escalas')}
        />
        <StatCard
          label="Vagas em aberto"
          value={health.open}
          icon={<AlertTriangle size={19} />}
          tone="peach"
          hint={`${health.coverage}% da escala preenchida`}
          onClick={() => nav('/app/escalas')}
        />
        <StatCard
          label="Disponibilidade"
          value={`${percent(availabilityOk.length, activeVols.length)}%`}
          icon={<Clock3 size={19} />}
          tone="mint"
          hint={`${missingAvail.length} pessoas ainda não responderam`}
          onClick={() => nav('/app/disponibilidade')}
        />
        <StatCard
          label="Voluntários ativos"
          value={activeVols.length}
          icon={<Users size={19} />}
          tone="sky"
          trend={{ value: `${pending.length} aguardando triagem`, up: true }}
          onClick={() => nav('/app/voluntarios')}
        />
      </div>

      <div className="grid side mt-20">
        <div className="col gap-20">
          {/* Próximos cultos */}
          <Card>
            <div className="card-head">
              <div>
                <h3 className="h3">Próximos cultos</h3>
                <p className="sub" style={{ fontSize: 12.5 }}>
                  Confirme presenças e complete as vagas
                </p>
              </div>
              <Btn variant="ghost" size="sm" onClick={() => nav('/app/eventos')} iconRight={<ChevronRight size={15} />}>
                Todos os eventos
              </Btn>
            </div>
            <div className="card-body" style={{ paddingTop: 8 }}>
              {upcoming.length === 0 && (
                <div className="empty">
                  <CalendarDays size={22} />
                  <strong>Nenhum culto agendado</strong>
                </div>
              )}
              {upcoming.map((evt) => {
                const filled = evt.slots.filter((s) => s.volunteerId).length;
                const total = evt.slots.length;
                const confirmed = evt.slots.filter((s) => s.status === 'confirmed' || s.status === 'checked_in').length;
                const people = evt.slots.filter((s) => s.volunteerId).slice(0, 5).map((s) => {
                  const v = look.vol(s.volunteerId);
                  return { name: v?.name || '', color: v?.avatarColor };
                });
                return (
                  <div
                    key={evt.id}
                    className="row between wrap gap-12"
                    style={{ padding: '13px 0', borderBottom: '1px solid var(--line)', cursor: 'pointer' }}
                    onClick={() => nav(`/app/eventos/${evt.id}`)}
                  >
                    <div className="row gap-12" style={{ minWidth: 0 }}>
                      <div
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 14,
                          background: evt.isSpecial ? 'var(--accent-050)' : 'var(--primary-050)',
                          color: evt.isSpecial ? 'var(--accent-600)' : 'var(--primary-700)',
                          display: 'grid',
                          placeItems: 'center',
                          textAlign: 'center',
                          flex: 'none',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1 }}>{Number(evt.date.slice(8, 10))}</div>
                          <div style={{ fontSize: 9, fontWeight: 750, textTransform: 'uppercase' }}>
                            {formatDateLong(evt.date).split(' ')[1]}
                          </div>
                        </div>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="row gap-6">
                          <span className="strong truncate" style={{ fontSize: 13.5 }}>
                            {evt.title}
                          </span>
                          <StatusBadge status={evt.status} />
                        </div>
                        <div className="tiny mt-4" style={{ fontWeight: 500 }}>
                          {formatRange(evt.startTime, evt.endTime)} · {evt.location}
                        </div>
                        <div className="row gap-8 mt-8">
                          <AvatarStack people={people} size={22} max={5} />
                          <span className="tiny" style={{ fontWeight: 600 }}>
                            {filled}/{total} vagas · {confirmed} confirmados
                          </span>
                        </div>
                      </div>
                    </div>
                    <div style={{ width: 120 }}>
                      <div className="row between mb-8">
                        <span className="tiny" style={{ fontWeight: 600 }}>
                          {percent(filled, total)}%
                        </span>
                        {total - filled > 0 ? (
                          <span className="tiny" style={{ color: 'var(--accent-600)', fontWeight: 700 }}>
                            {total - filled} abertas
                          </span>
                        ) : (
                          <span className="tiny" style={{ color: 'var(--success)', fontWeight: 700 }}>
                            completa
                          </span>
                        )}
                      </div>
                      <ProgressBar value={percent(filled, total)} tone={percent(filled, total) === 100 ? 'mint' : 'default'} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Saúde da escala */}
          <Card pad>
            <SectionTitle
              title="Saúde da escala"
              sub="Cobertura das vagas nas últimas semanas"
              action={<Chip tone="mint" size="sm"><TrendingUp size={12} /> boa</Chip>}
            />
            <div className="row gap-24 wrap" style={{ alignItems: 'flex-end' }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <div className="row gap-8" style={{ alignItems: 'baseline' }}>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: 34, fontWeight: 800, letterSpacing: '-0.04em' }}>
                    {health.coverage}%
                  </span>
                  <span className="chip mint sm">+6 pts</span>
                </div>
                <div className="tiny" style={{ fontWeight: 500, marginBottom: 10 }}>
                  média de preenchimento do mês
                </div>
                <TrendChart data={coverageSeries} height={104} showGrid />
                <div className="row between mt-4">
                  {['jul', 'ago', 'set', 'out', 'nov', 'dez'].map((m) => (
                    <span key={m} className="tiny" style={{ fontSize: 10, fontWeight: 500 }}>
                      {m}
                    </span>
                  ))}
                </div>
              </div>
              <div className="row gap-16" style={{ alignItems: 'center' }}>
                <Donut
                  size={124}
                  segments={[
                    { value: slotCounts.checked, color: '#16976B' },
                    { value: slotCounts.confirmed, color: '#4B3ED8' },
                    { value: slotCounts.assigned, color: '#A99FF8' },
                    { value: slotCounts.open, color: '#F4814B' },
                    { value: slotCounts.absent, color: '#D94550' },
                  ]}
                  center={
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--font-display)' }}>{health.slots}</div>
                      <div className="tiny" style={{ fontWeight: 500 }}>
                        vagas
                      </div>
                    </div>
                  }
                />
                <div className="col gap-8">
                  {[
                    ['Presentes', slotCounts.checked, '#16976B'],
                    ['Confirmadas', slotCounts.confirmed, '#4B3ED8'],
                    ['Escaladas', slotCounts.assigned, '#A99FF8'],
                    ['Em aberto', slotCounts.open, '#F4814B'],
                  ].map(([label, value, color]) => (
                    <div className="row gap-6" key={label as string}>
                      <span style={{ width: 8, height: 8, borderRadius: 3, background: color as string }} />
                      <span className="tiny" style={{ fontWeight: 600 }}>
                        {label}: <strong>{value as number}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="row gap-8 mt-16 wrap">
              <Chip tone="rose" size="sm">
                <AlertTriangle size={12} /> {health.overloaded.length} voluntários com carga alta
              </Chip>
              <Chip tone="sky" size="sm">
                <Users size={12} /> {health.notUsed} sem servir neste mês
              </Chip>
              <Chip tone="teal" size="sm">
                <Repeat2 size={12} /> {openSwaps.length} trocas pendentes
              </Chip>
            </div>
          </Card>
        </div>

        {/* Coluna direita */}
        <div className="col gap-20">
          {/* Atenção */}
          <Card pad>
            <SectionTitle title="Precisa da sua atenção" />
            <div className="col gap-10">
              {pending.length > 0 && (
                <Link to="/app/triagem" className="row gap-10 card-hover" style={{ background: 'var(--warning-bg)', borderRadius: 14, padding: 12 }}>
                  <span className="stat-icon" style={{ width: 32, height: 32, marginBottom: 0, background: 'rgba(255,255,255,.7)', color: 'var(--warning)', borderRadius: 10 }}>
                    <ClipboardCheck size={16} />
                  </span>
                  <div className="grow">
                    <div className="strong" style={{ fontSize: 12.5 }}>
                      {pending.length} cadastros na triagem
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      Aguardando aprovação do líder
                    </div>
                  </div>
                  <ChevronRight size={16} style={{ color: 'var(--warning)' }} />
                </Link>
              )}
              {openSwaps.length > 0 && (
                <Link to="/app/trocas" className="row gap-10 card-hover" style={{ background: 'var(--peach)', borderRadius: 14, padding: 12 }}>
                  <span className="stat-icon" style={{ width: 32, height: 32, marginBottom: 0, background: 'rgba(255,255,255,.7)', color: 'var(--peach-ink)', borderRadius: 10 }}>
                    <Repeat2 size={16} />
                  </span>
                  <div className="grow">
                    <div className="strong" style={{ fontSize: 12.5 }}>
                      {openSwaps.length} trocas aguardando
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {openSwaps.filter((s) => s.acceptedBy).length} com candidato aceito
                    </div>
                  </div>
                  <ChevronRight size={16} style={{ color: 'var(--peach-ink)' }} />
                </Link>
              )}
              {careAlerts.length > 0 && (
                <Link to="/app/cuidado" className="row gap-10 card-hover" style={{ background: 'var(--rose)', borderRadius: 14, padding: 12 }}>
                  <span className="stat-icon" style={{ width: 32, height: 32, marginBottom: 0, background: 'rgba(255,255,255,.7)', color: 'var(--rose-ink)', borderRadius: 10 }}>
                    <HeartPulse size={16} />
                  </span>
                  <div className="grow">
                    <div className="strong" style={{ fontSize: 12.5 }}>
                      {careAlerts.length} alerta de cuidado
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      Voluntários com energia baixa
                    </div>
                  </div>
                  <ChevronRight size={16} style={{ color: 'var(--rose-ink)' }} />
                </Link>
              )}
              {health.open > 0 && (
                <Link to="/app/escalas" className="row gap-10 card-hover" style={{ background: 'var(--sky)', borderRadius: 14, padding: 12 }}>
                  <span className="stat-icon" style={{ width: 32, height: 32, marginBottom: 0, background: 'rgba(255,255,255,.7)', color: 'var(--sky-ink)', borderRadius: 10 }}>
                    <AlertTriangle size={16} />
                  </span>
                  <div className="grow">
                    <div className="strong" style={{ fontSize: 12.5 }}>
                      {health.open} vagas em aberto
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      Use a escala automática para completar
                    </div>
                  </div>
                  <ChevronRight size={16} style={{ color: 'var(--sky-ink)' }} />
                </Link>
              )}
            </div>
          </Card>

          {/* Disponibilidade */}
          <Card pad>
            <SectionTitle
              title="Disponibilidade do mês"
              sub={`${availabilityOk.length} de ${activeVols.length} já responderam`}
              action={
                <Chip tone={missingAvail.length ? 'gold' : 'mint'} size="sm">
                  {missingAvail.length ? `${missingAvail.length} pendentes` : 'Completo'}
                </Chip>
              }
            />
            <ProgressBar value={percent(availabilityOk.length, activeVols.length)} tone={missingAvail.length ? 'accent' : 'mint'} />
            <div className="col gap-8 mt-16">
              {missingAvail.slice(0, 4).map((v) => (
                <div className="row gap-10" key={v.id}>
                  <Avatar name={v.name} color={v.avatarColor} size={28} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="strong truncate" style={{ fontSize: 12.5 }}>
                      {v.name}
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {look.dep(v.departmentIds[0])?.name}
                    </div>
                  </div>
                  <button className="btn btn-outline btn-xs" title="Cobrar no WhatsApp" onClick={() => nav('/app/disponibilidade')}>
                    <MessageCircle size={12} /> Cobrar
                  </button>
                </div>
              ))}
              {missingAvail.length === 0 && (
                <div className="row gap-8" style={{ fontSize: 12.5, color: 'var(--success)', fontWeight: 600 }}>
                  <CheckCircle2 size={16} /> Todos responderam. Ufa!
                </div>
              )}
            </div>
            <Btn variant="soft" size="sm" block className="mt-16" onClick={() => nav('/app/disponibilidade')}>
              Gerenciar disponibilidade
            </Btn>
          </Card>

          {/* Aniversariantes */}
          <Card pad style={{ overflow: 'hidden', position: 'relative' }}>
            <SectionTitle
              title="Aniversariantes"
              action={<Btn variant="ghost" size="xs" onClick={() => nav('/app/aniversariantes')}>Ver todos</Btn>}
            />
            {birthdays[0]?.days === 0 && (
              <div
                className="row gap-8"
                style={{ background: 'var(--gold)', color: 'var(--gold-ink)', borderRadius: 12, padding: '9px 12px', marginBottom: 12, fontSize: 12, fontWeight: 700 }}
              >
                <PartyPopper size={15} /> Hoje é aniversário de {birthdays[0].v.name.split(' ')[0]}!
              </div>
            )}
            <div className="col gap-10">
              {birthdays.slice(0, 4).map(({ v, days }) => (
                <div className="row gap-10" key={v.id}>
                  <Avatar name={v.name} color={v.avatarColor} size={32} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="strong truncate" style={{ fontSize: 12.5 }}>
                      {v.name}
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {formatDateLong(v.birthDate).slice(4)} · {look.dep(v.departmentIds[0])?.name}
                    </div>
                  </div>
                  <Chip tone={days <= 7 ? 'gold' : undefined} size="sm">
                    {days === 0 ? 'hoje' : `${days}d`}
                  </Chip>
                </div>
              ))}
            </div>
          </Card>

          {/* Carga da equipe */}
          <Card pad>
            <SectionTitle title="Mais escalados no mês" sub="Atenção à sobrecarga" action={<Chip size="sm" tone="mint"><ArrowUpRight size={12} /> equilíbrio</Chip>} />
            <div className="col gap-10">
              {Object.entries(loadOf(db, month))
                .sort((a, b) => b[1] - a[1])
                .slice(0, 4)
                .map(([id, n]) => {
                  const v = look.vol(id);
                  return (
                    <div className="row gap-10" key={id}>
                      <Avatar name={v?.name || ''} color={v?.avatarColor} size={28} />
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="strong truncate" style={{ fontSize: 12.5 }}>
                          {v?.name}
                        </div>
                        <ProgressBar value={(n / 8) * 100} tone={n >= 5 ? 'accent' : 'default'} height={5} />
                      </div>
                      <span className="tiny strong" style={{ color: n >= 5 ? 'var(--accent-600)' : 'var(--ink-2)' }}>
                        {n}x
                      </span>
                    </div>
                  );
                })}
            </div>
            <Btn variant="ghost" size="sm" block className="mt-12" onClick={() => nav('/app/relatorios')} iconRight={<ChevronRight size={14} />}>
              Ver relatórios completos
            </Btn>
          </Card>
        </div>
      </div>
    </>
  );
};
