import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarX2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MessageCircle,
  Moon,
  RefreshCw,
  Send,
  Sun,
  Sunrise,
  Users,
} from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { WhatsAppSheet } from '../components/WhatsAppSheet';
import { isValidPhone, messageAvailability } from '../lib/whatsapp';
import { deliverWhatsApp } from '../lib/whatsappDelivery';
import { Avatar, Btn, Card, Chip, Field, PageHead, ProgressBar, SectionTitle, StatCard, StatusBadge } from '../components/ui';
import {
  formatDateLong,
  monthDays,
  monthKey,
  monthLabel,
  percent,
  shiftMonth,
  todayISO,
  WEEKDAYS_SHORT,
  weekdayOf,
} from '../lib/utils';
import { Period } from '../lib/types';

const PERIODS: { id: Period; label: string; icon: React.ReactNode }[] = [
  { id: 'morning', label: 'Manhã', icon: <Sunrise size={14} /> },
  { id: 'afternoon', label: 'Tarde', icon: <Sun size={14} /> },
  { id: 'evening', label: 'Noite', icon: <Moon size={14} /> },
];

export const Availability: React.FC = () => {
  const { db, me, role, setAvailability, notify } = useApp();
  const look = useLookups();
  const isManager = role === 'admin' || role === 'leader';
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [waOpen, setWaOpen] = useState(false);
  const [selectedVol, setSelectedVol] = useState<string>(me?.id || '');

  const myAv = db.availability.find((a) => a.volunteerId === me?.id && a.month === month);
  const [blocked, setBlocked] = useState<string[]>(myAv?.blockedDates || []);
  const [periods, setPeriods] = useState<Period[]>(myAv?.periods || ['morning', 'afternoon', 'evening']);
  const [note, setNote] = useState(myAv?.note || '');

  React.useEffect(() => {
    const av = db.availability.find((a) => a.volunteerId === me?.id && a.month === month);
    setBlocked(av?.blockedDates || []);
    setPeriods(av?.periods || ['morning', 'afternoon', 'evening']);
    setNote(av?.note || '');
  }, [month, me?.id, db.availability]);

  const active = db.volunteers.filter((v) => v.status === 'active');
  const responded = active.filter((v) => db.availability.some((a) => a.volunteerId === v.id && a.month === month));
  const missing = active.filter((v) => !responded.includes(v));

  const days = monthDays(month);
  const availabilityFor = (date: string) => {
    const list = db.availability.filter((a) => a.month === month);
    return active.filter((v) => {
      const av = list.find((a) => a.volunteerId === v.id);
      if (!av) return true;
      return !av.blockedDates.includes(date);
    });
  };

  const teamStats = useMemo(
    () =>
      days.map((d) => ({
        date: d,
        count: availabilityFor(d).length,
      })),
    [db.availability, active.length, month], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const toggleDay = (d: string) => {
    setBlocked((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const submit = () => {
    if (!me) return;
    if (!periods.length) {
      notify('Selecione ao menos um período', 'danger');
      return;
    }
    setAvailability(me.id, month, blocked, periods, note);
  };

  const selected = db.volunteers.find((v) => v.id === selectedVol) || me;
  const selectedAv = db.availability.find((a) => a.volunteerId === selected?.id && a.month === month);

  /** Cobrar a disponibilidade de uma pessoa (pela API ou abrindo o WhatsApp) */
  const cobrar = async (v: (typeof missing)[number]) => {
    if (!isValidPhone(v.phone)) {
      notify('Esta pessoa não tem WhatsApp cadastrado — complete o contato no perfil dela.', 'danger');
      return;
    }
    try {
      const out = await deliverWhatsApp({
        phone: v.phone,
        text: messageAvailability(v, monthLabel(month), db.settings),
        name: v.name,
        volunteerId: v.id,
      });
      notify(out.channel === 'link' ? out.label : `${out.label} para ${v.name.split(' ')[0]}`, out.channel === 'link' ? 'default' : 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Falha ao cobrar', 'danger');
    }
  };

  return (
    <>
      <PageHead
        eyebrow="Disponibilidade"
        title={isManager ? 'Coleta de disponibilidade' : 'Minha disponibilidade'}
        subtitle={
          isManager
            ? 'Saiba quem pode servir em cada data antes de montar a escala do próximo mês.'
            : 'Marque os dias em que você não pode servir. A liderança monta a escala a partir daqui.'
        }
      >
        <div className="row gap-4">
          <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mês anterior">
            <ChevronLeft size={18} />
          </button>
          <span className="chip lg" style={{ background: 'var(--surface)', border: '1px solid var(--line)', minWidth: 150, justifyContent: 'center' }}>
            {monthLabel(month)}
          </span>
          <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Próximo mês">
            <ChevronRight size={18} />
          </button>
        </div>
        {isManager && (
          <Btn variant="outline" icon={<MessageCircle size={15} />} onClick={() => setWaOpen(true)}>
            Cobrar {missing.length} pendentes
          </Btn>
        )}
      </PageHead>

      {isManager && (
        <div className="grid c4" style={{ marginBottom: 20 }}>
          <StatCard label="Responderam" value={`${responded.length}/${active.length}`} icon={<Users size={18} />} tone="mint" />
          <StatCard label="Pendentes" value={missing.length} icon={<Clock3 size={18} />} tone="peach" hint="Cobrança automática em 48h" />
          <StatCard label="Média de bloqueios" value={Math.round(db.availability.filter((a) => a.month === month).reduce((acc, a) => acc + a.blockedDates.length, 0) / (db.availability.filter((a) => a.month === month).length || 1))} icon={<CalendarX2 size={18} />} tone="lilac" hint="datas indisponíveis por pessoa" />
          <StatCard label="Cobertura potencial" value={`${percent(active.length - missing.length, active.length)}%`} icon={<CalendarCheck2 size={18} />} tone="sky" />
        </div>
      )}

      <div className="grid side">
        {/* Calendário */}
        <div className="col gap-16">
          <Card pad>
            <SectionTitle
              title={isManager ? 'Mapa de disponibilidade da equipe' : 'Marque os dias que você não pode'}
              sub={isManager ? 'Quanto mais escuro, mais gente disponível' : 'Toque em um dia para marcar como indisponível'}
              action={<Chip size="sm" tone="lilac">{days.filter((d) => !blocked.includes(d)).length} dias livres</Chip>}
            />
            <div className="grid" style={{ gridTemplateColumns: 'repeat(7, minmax(0,1fr))', gap: 6, marginBottom: 8 }}>
              {WEEKDAYS_SHORT.map((d) => (
                <div key={d} className="tiny" style={{ textAlign: 'center', fontWeight: 700 }}>
                  {d}
                </div>
              ))}
              {Array.from({ length: weekdayOf(days[0]) }).map((_, i) => (
                <div key={`b${i}`} />
              ))}
              {days.map((d) => {
                const isBlocked = blocked.includes(d);
                const count = teamStats.find((t) => t.date === d)?.count || 0;
                const intensity = isManager ? count / Math.max(active.length, 1) : 0;
                return (
                  <button
                    key={d}
                    onClick={() => !isManager && toggleDay(d)}
                    style={{
                      aspectRatio: '1 / .92',
                      borderRadius: 12,
                      border: `1px solid ${isBlocked ? 'var(--danger)' : 'var(--line)'}`,
                      background: isManager
                        ? `rgba(75,62,216,${0.06 + intensity * 0.5})`
                        : isBlocked
                          ? 'var(--danger-bg)'
                          : d === todayISO()
                            ? 'var(--primary-050)'
                            : 'var(--surface)',
                      color: isBlocked ? 'var(--danger)' : 'var(--ink-2)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 2,
                      cursor: isManager ? 'default' : 'pointer',
                      transition: 'all .18s',
                    }}
                  >
                    <span className="strong" style={{ fontSize: 13 }}>
                      {Number(d.slice(8, 10))}
                    </span>
                    {isManager ? (
                      <span className="tiny" style={{ fontWeight: 600, fontSize: 9.5, opacity: 0.85 }}>
                        {count} livres
                      </span>
                    ) : isBlocked ? (
                      <CalendarX2 size={12} />
                    ) : (
                      <Check size={12} style={{ color: 'var(--success)' }} />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="row gap-12 wrap">
              <span className="tiny row gap-4" style={{ fontWeight: 600 }}>
                <span style={{ width: 9, height: 9, borderRadius: 3, background: 'var(--surface)', border: '1px solid var(--line)' }} /> disponível
              </span>
              <span className="tiny row gap-4" style={{ fontWeight: 600 }}>
                <span style={{ width: 9, height: 9, borderRadius: 3, background: 'var(--danger-bg)', border: '1px solid var(--danger)' }} /> indisponível
              </span>
              {isManager && (
                <span className="tiny row gap-4" style={{ fontWeight: 600 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 3, background: 'rgba(75,62,216,.5)' }} /> mais voluntários livres
                </span>
              )}
            </div>
          </Card>

          {!isManager && (
            <Card pad>
              <SectionTitle title="Preferência de período" sub="Em quais horários você costuma servir?" />
              <div className="row gap-8 wrap">
                {PERIODS.map((p) => {
                  const on = periods.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => setPeriods((prev) => (on ? prev.filter((x) => x !== p.id) : [...prev, p.id]))}
                      className="btn"
                      style={{
                        background: on ? 'var(--primary)' : 'var(--surface)',
                        color: on ? '#fff' : 'var(--ink-2)',
                        borderColor: on ? 'transparent' : 'var(--line-strong)',
                      }}
                    >
                      {p.icon} {p.label}
                    </button>
                  );
                })}
              </div>
              <Field label="Observação para a liderança" hint="Ex.: só posso servir depois das 18h por causa do trabalho">
                <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              <Btn variant="primary" block className="mt-16" icon={<Send size={15} />} onClick={submit}>
                Enviar disponibilidade
              </Btn>
              {myAv && (
                <p className="tiny mt-8" style={{ textAlign: 'center', fontWeight: 500 }}>
                  Última atualização em {new Date(myAv.submittedAt).toLocaleDateString('pt-BR')} · +15 pontos por enviar no prazo
                </p>
              )}
            </Card>
          )}
        </div>

        {/* Lateral */}
        <div className="col gap-16">
          {isManager ? (
            <>
              <Card pad>
                <SectionTitle title="Quem já respondeu" sub={`${responded.length} de ${active.length}`} action={<Chip tone="mint" size="sm">{percent(responded.length, active.length)}%</Chip>} />
                <ProgressBar value={percent(responded.length, active.length)} tone="mint" />
                <div className="col gap-8 mt-16">
                  {responded.slice(0, 6).map((v) => {
                    const av = db.availability.find((a) => a.volunteerId === v.id && a.month === month);
                    return (
                      <button
                        key={v.id}
                        onClick={() => setSelectedVol(v.id)}
                        className="row gap-10"
                        style={{ border: 0, background: 'none', textAlign: 'left', padding: '2px 0' }}
                      >
                        <Avatar name={v.name} color={v.avatarColor} size={28} />
                        <div className="grow" style={{ minWidth: 0 }}>
                          <div className="strong truncate" style={{ fontSize: 12.5 }}>
                            {v.name}
                          </div>
                          <div className="tiny" style={{ fontWeight: 500 }}>
                            {av?.blockedDates.length} bloqueios · {av?.periods.map((p) => PERIODS.find((x) => x.id === p)?.label).join(', ')}
                          </div>
                        </div>
                        <Check size={15} style={{ color: 'var(--success)' }} />
                      </button>
                    );
                  })}
                </div>
              </Card>

              <Card pad>
                <SectionTitle title="Pendentes" sub="Envie um lembrete amigável" action={<Chip tone="gold" size="sm">{missing.length}</Chip>} />
                <div className="col gap-8">
                  {missing.slice(0, 6).map((v) => (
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
                      <button
                        className="btn btn-outline btn-xs"
                        onClick={() => void cobrar(v)}
                        disabled={!isValidPhone(v.phone)}
                        title={isValidPhone(v.phone) ? 'Enviar cobrança pelo WhatsApp' : 'Cadastre o WhatsApp desta pessoa'}
                      >
                        <MessageCircle size={12} /> Cobrar
                      </button>
                    </div>
                  ))}
                  {!missing.length && (
                    <div className="row gap-8" style={{ fontSize: 12.5, color: 'var(--success)', fontWeight: 600 }}>
                      <Check size={16} /> Todos responderam!
                    </div>
                  )}
                </div>
              </Card>

              {selected && (
                <Card pad style={{ background: 'var(--surface-2)' }}>
                  <SectionTitle
                    title={selected.name}
                    sub={look.dep(selected.departmentIds[0])?.name}
                    action={<StatusBadge status={selectedAv ? 'active' : 'pending'} label={selectedAv ? 'respondeu' : 'pendente'} />}
                  />
                  {selectedAv ? (
                    <>
                      <div className="row between" style={{ fontSize: 12.5, padding: '4px 0' }}>
                        <span className="muted">Dias bloqueados</span>
                        <span className="strong">{selectedAv.blockedDates.length}</span>
                      </div>
                      <div className="row between" style={{ fontSize: 12.5, padding: '4px 0' }}>
                        <span className="muted">Períodos</span>
                        <span className="strong">{selectedAv.periods.map((p) => PERIODS.find((x) => x.id === p)?.label).join(' · ')}</span>
                      </div>
                      {selectedAv.blockedDates.length > 0 && (
                        <div className="row wrap gap-4 mt-8">
                          {selectedAv.blockedDates.sort().map((d) => (
                            <Chip key={d} size="sm" tone="rose">
                              {formatDateLong(d)}
                            </Chip>
                          ))}
                        </div>
                      )}
                      {selectedAv.note && <p className="sub mt-8" style={{ fontSize: 12 }}>“{selectedAv.note}”</p>}
                    </>
                  ) : (
                    <div className="row gap-8" style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                      <RefreshCw size={14} /> Ainda não enviou a disponibilidade deste mês.
                    </div>
                  )}
                </Card>
              )}
            </>
          ) : (
            <>
              <Card pad style={{ background: 'var(--grad-mesh), var(--surface)' }}>
                <div className="row between">
                  <div>
                    <div className="eyebrow">Prazo</div>
                    <h3 className="h3 mt-4">Preencha até dia 25</h3>
                  </div>
                  <CalendarCheck2 size={20} style={{ color: 'var(--primary)' }} />
                </div>
                <p className="sub mt-8" style={{ fontSize: 12.5 }}>
                  Quem responde no prazo entra primeiro na escala automática e ganha pontos de engajamento.
                </p>
                <div className="row gap-8 mt-12">
                  <Chip tone="lilac" size="sm">+15 pontos</Chip>
                  <Chip tone="mint" size="sm">prioridade na escala</Chip>
                </div>
              </Card>

              <Card pad>
                <SectionTitle title="Seu resumo" />
                <div className="row between" style={{ fontSize: 12.5, padding: '5px 0' }}>
                  <span className="muted">Dias disponíveis</span>
                  <span className="strong">{days.length - blocked.length}</span>
                </div>
                <div className="row between" style={{ fontSize: 12.5, padding: '5px 0' }}>
                  <span className="muted">Dias bloqueados</span>
                  <span className="strong" style={{ color: 'var(--danger)' }}>{blocked.length}</span>
                </div>
                <div className="row between" style={{ fontSize: 12.5, padding: '5px 0' }}>
                  <span className="muted">Períodos marcados</span>
                  <span className="strong">{periods.length}</span>
                </div>
                <div className="mt-12">
                  <ProgressBar value={percent(days.length - blocked.length, days.length)} tone="mint" />
                </div>
              </Card>

              <Card pad>
                <SectionTitle title="Minhas próximas escalas" />
                <div className="col gap-8">
                  {db.events
                    .filter((e) => e.date >= todayISO() && e.date.startsWith(month) && e.slots.some((s) => s.volunteerId === me?.id))
                    .slice(0, 4)
                    .map((e) => (
                      <div key={e.id} className="row gap-10">
                        <span className="chip sm primary" style={{ minWidth: 48, justifyContent: 'center' }}>
                          {formatDateLong(e.date)}
                        </span>
                        <div className="grow" style={{ minWidth: 0 }}>
                          <div className="strong truncate" style={{ fontSize: 12 }}>
                            {e.title}
                          </div>
                          <div className="tiny" style={{ fontWeight: 500 }}>
                            {look.role(e.slots.find((s) => s.volunteerId === me?.id)?.roleId)?.name}
                          </div>
                        </div>
                      </div>
                    ))}
                  {!db.events.some((e) => e.date >= todayISO() && e.slots.some((s) => s.volunteerId === me?.id)) && (
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      Nenhuma escala futura ainda.
                    </div>
                  )}
                </div>
              </Card>
            </>
          )}
        </div>
      </div>

      <WhatsAppSheet
        open={waOpen}
        onClose={() => setWaOpen(false)}
        title="Cobrar disponibilidade"
        subtitle={`${missing.length} voluntário(s) ainda não responderam ${monthLabel(month)}`}
        recipients={missing.map((v) => ({
          id: v.id,
          name: v.name,
          phone: v.phone,
          detail: look.dep(v.departmentIds[0])?.name,
          message: messageAvailability(v, monthLabel(month), db.settings),
        }))}
        message={messageAvailability(missing[0] || ({ name: 'voluntário', id: '', email: '', phone: '' } as any), monthLabel(month), db.settings)}
        actionLabel="Cobrar"
        emptyLabel="Todo mundo já respondeu este mês. 🎉"
      />
    </>
  );
};
