import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock3,
  LayoutList,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import {
  AvatarStack,
  Btn,
  Card,
  Chip,
  EmptyState,
  Field,
  Modal,
  PageHead,
  ProgressBar,
  Segmented,
  StatusBadge,
} from '../components/ui';
import {
  formatDateLong,
  formatRange,
  formatTime,
  monthDays,
  monthKey,
  monthLabel,
  percent,
  shiftMonth,
  todayISO,
  uid,
  WEEKDAYS_SHORT,
  weekdayOf,
} from '../lib/utils';
import { EventSlot, ID, ScheduleEvent } from '../lib/types';

export const Events: React.FC = () => {
  const { db, role, addEvent, notify } = useApp();
  const look = useLookups();
  const nav = useNavigate();
  const isManager = role === 'admin' || role === 'leader';

  const [month, setMonth] = useState(monthKey(todayISO()));
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);

  const [draft, setDraft] = useState({
    title: '',
    templateId: db.templates[0]?.id || '',
    date: todayISO(),
    startTime: '19:00',
    endTime: '21:00',
    location: 'Templo principal',
    notes: '',
    isSpecial: false,
  });

  const events = useMemo(
    () =>
      db.events
        .filter((e) => e.date.startsWith(month))
        .filter((e) => status === 'all' || e.status === status)
        .filter((e) => e.title.toLowerCase().includes(query.toLowerCase()))
        .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)),
    [db.events, month, status, query],
  );

  const byDate = useMemo(() => {
    const map: Record<string, ScheduleEvent[]> = {};
    events.forEach((e) => {
      map[e.date] = [...(map[e.date] || []), e];
    });
    return map;
  }, [events]);

  const applyTemplate = (id: ID) => {
    const tpl = db.templates.find((t) => t.id === id);
    setDraft((d) => ({
      ...d,
      templateId: id,
      title: tpl ? tpl.name : d.title,
      startTime: tpl?.startTime || d.startTime,
      endTime: tpl?.endTime || d.endTime,
      isSpecial: tpl?.weekday === null,
    }));
  };

  const createEvent = () => {
    const tpl = db.templates.find((t) => t.id === draft.templateId);
    const slots: EventSlot[] = (tpl?.slots || []).flatMap(({ roleId, quantity }) => {
      const r = db.roles.find((x) => x.id === roleId);
      return Array.from({ length: quantity }, () => ({
        id: uid('slot'),
        roleId,
        departmentId: r?.departmentId || db.departments[0]?.id || '',
        status: 'open' as const,
      }));
    });
    const id = addEvent({
      title: draft.title || 'Novo evento',
      templateId: draft.templateId,
      date: draft.date,
      startTime: draft.startTime,
      endTime: draft.endTime,
      location: draft.location,
      status: 'draft',
      departmentIds: tpl?.departmentIds || db.departments.map((d) => d.id),
      slots,
      runSheet: tpl
        ? [
            { id: uid('rs'), time: tpl.startTime, title: 'Abertura e oração', minutes: 5 },
            { id: uid('rs'), time: tpl.startTime, title: 'Louvor', minutes: 25 },
            { id: uid('rs'), time: tpl.startTime, title: 'Palavra', minutes: 45 },
          ]
        : [],
      setlist: [],
      notes: draft.notes,
      isSpecial: draft.isSpecial,
    });
    setCreateOpen(false);
    notify('Evento criado com as vagas do template', 'success');
    nav(`/app/eventos/${id}`);
  };

  const calendarDays = monthDays(month);
  const firstWeekday = weekdayOf(calendarDays[0]);
  const blanks = Array.from({ length: firstWeekday });

  return (
    <>
      <PageHead
        eyebrow="Eventos"
        title="Agenda de cultos e encontros"
        subtitle="Cultos recorrentes, conferências e eventos especiais com vagas abertas para candidatura."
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
        <Segmented
          options={[
            { id: 'list', label: 'Lista' },
            { id: 'calendar', label: 'Calendário' },
          ]}
          value={view}
          onChange={(v) => setView(v as 'list' | 'calendar')}
        />
        {isManager && (
          <Btn variant="primary" icon={<CalendarPlus size={16} />} onClick={() => setCreateOpen(true)}>
            Novo evento
          </Btn>
        )}
      </PageHead>

      <Card pad-sm style={{ marginBottom: 16 }}>
        <div className="row between wrap gap-12">
          <div className="input-icon" style={{ maxWidth: 320, flex: 1 }}>
            <Search size={16} />
            <input className="input" placeholder="Buscar evento..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="row gap-8 wrap">
            {[
              ['all', 'Todos'],
              ['published', 'Publicados'],
              ['draft', 'Rascunhos'],
              ['done', 'Realizados'],
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => setStatus(id)}
                className={`chip ${status === id ? 'primary' : 'outline'}`}
                style={{ cursor: 'pointer', height: 30 }}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="tiny" style={{ fontWeight: 500 }}>
            {events.length} eventos em {monthLabel(month)}
          </span>
        </div>
      </Card>

      {view === 'calendar' ? (
        <Card pad>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(7, minmax(0,1fr))', gap: 6 }}>
            {WEEKDAYS_SHORT.map((d) => (
              <div key={d} className="tiny" style={{ textAlign: 'center', fontWeight: 700, padding: '4px 0' }}>
                {d}
              </div>
            ))}
            {blanks.map((_, i) => (
              <div key={`b${i}`} />
            ))}
            {calendarDays.map((day) => {
              const dayEvents = byDate[day] || [];
              const isToday = day === todayISO();
              return (
                <div
                  key={day}
                  style={{
                    minHeight: 86,
                    borderRadius: 12,
                    border: `1px solid ${isToday ? 'var(--primary)' : 'var(--line)'}`,
                    background: isToday ? 'var(--primary-050)' : dayEvents.length ? 'var(--surface)' : 'var(--surface-2)',
                    padding: 6,
                  }}
                >
                  <div className="row between" style={{ padding: '0 2px 4px' }}>
                    <span className="tiny strong" style={{ color: isToday ? 'var(--primary)' : 'var(--muted)' }}>
                      {Number(day.slice(8, 10))}
                    </span>
                    {dayEvents.length > 1 && <span className="tiny">{dayEvents.length}</span>}
                  </div>
                  {dayEvents.slice(0, 2).map((e) => (
                    <button
                      key={e.id}
                      onClick={() => nav(`/app/eventos/${e.id}`)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        border: 0,
                        borderRadius: 7,
                        padding: '4px 6px',
                        marginBottom: 3,
                        background: e.isSpecial ? 'var(--peach)' : 'var(--lilac)',
                        color: e.isSpecial ? 'var(--peach-ink)' : 'var(--lilac-ink)',
                        fontSize: 9.5,
                        fontWeight: 750,
                        lineHeight: 1.25,
                      }}
                    >
                      {formatTime(e.startTime)} {e.title.replace('Culto de ', '').replace(' — ', ' ')}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <div className="col gap-12">
          {events.length === 0 && (
            <Card>
              <EmptyState
                icon={<CalendarDays size={24} />}
                title="Nenhum evento encontrado"
                description="Crie um evento a partir de um template para montar a equipe em segundos."
                action={<Btn variant="soft" onClick={() => setCreateOpen(true)}>Criar evento</Btn>}
              />
            </Card>
          )}
          {events.map((evt) => {
            const filled = evt.slots.filter((s) => s.volunteerId).length;
            const total = evt.slots.length;
            const people = evt.slots
              .filter((s) => s.volunteerId)
              .slice(0, 6)
              .map((s) => {
                const v = look.vol(s.volunteerId);
                return { name: v?.name || '', color: v?.avatarColor };
              });
            return (
              <Card key={evt.id} className="card-hover" pad-sm style={{ cursor: 'pointer' }} onClick={() => nav(`/app/eventos/${evt.id}`)}>
                <div className="row gap-16 wrap">
                  <div
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 18,
                      background: evt.isSpecial ? 'var(--accent-050)' : 'var(--primary-050)',
                      color: evt.isSpecial ? 'var(--accent-600)' : 'var(--primary-700)',
                      display: 'grid',
                      placeItems: 'center',
                      textAlign: 'center',
                      flex: 'none',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{Number(evt.date.slice(8, 10))}</div>
                      <div style={{ fontSize: 10, fontWeight: 750, textTransform: 'uppercase' }}>
                        {formatDateLong(evt.date).split(' ')[1]}
                      </div>
                    </div>
                  </div>
                  <div className="grow" style={{ minWidth: 220 }}>
                    <div className="row gap-8 wrap">
                      <span className="strong" style={{ fontSize: 15 }}>
                        {evt.title}
                      </span>
                      <StatusBadge status={evt.status} />
                      {evt.isSpecial && <Chip tone="peach" size="sm">especial</Chip>}
                    </div>
                    <div className="row gap-12 mt-4 wrap tiny" style={{ fontWeight: 500 }}>
                      <span className="row gap-4">
                        <Clock3 size={12} /> {formatRange(evt.startTime, evt.endTime)}
                      </span>
                      <span className="row gap-4">
                        <MapPin size={12} /> {evt.location}
                      </span>
                      <span className="row gap-4">
                        <Users size={12} /> {total} vagas
                      </span>
                    </div>
                    <div className="row gap-8 mt-8 wrap">
                      {evt.departmentIds.slice(0, 4).map((d) => (
                        <span key={d} className="chip sm" style={{ background: look.dep(d)?.color + '18', color: look.dep(d)?.color }}>
                          {look.dep(d)?.name}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="row gap-16 wrap" style={{ alignItems: 'center' }}>
                    <AvatarStack people={people} size={26} max={5} />
                    <div style={{ width: 130 }}>
                      <div className="row between mb-8">
                        <span className="tiny strong">{filled}/{total}</span>
                        <span className="tiny" style={{ fontWeight: 500 }}>{percent(filled, total)}%</span>
                      </div>
                      <ProgressBar value={percent(filled, total)} tone={filled === total ? 'mint' : 'default'} />
                    </div>
                    <ChevronRight size={18} style={{ color: 'var(--muted)' }} />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Novo evento"
        subtitle="Escolha um template para já vir com as vagas certas."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Btn>
            <Btn variant="primary" onClick={createEvent} icon={<Plus size={15} />} disabled={!draft.title}>
              Criar evento
            </Btn>
          </>
        }
      >
        <div className="col gap-14" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Template">
            <div className="col gap-6">
              {db.templates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => applyTemplate(t.id)}
                  className="row between"
                  style={{
                    border: `1px solid ${draft.templateId === t.id ? 'var(--primary)' : 'var(--line)'}`,
                    background: draft.templateId === t.id ? 'var(--primary-050)' : 'var(--surface)',
                    borderRadius: 12,
                    padding: '9px 12px',
                    textAlign: 'left',
                  }}
                >
                  <div>
                    <div className="strong" style={{ fontSize: 12.5 }}>
                      {t.name}
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {t.weekday === null ? 'Especial' : t.recurrence} · {t.slots.reduce((a, s) => a + s.quantity, 0)} vagas
                    </div>
                  </div>
                  <Sparkles size={15} style={{ color: draft.templateId === t.id ? 'var(--primary)' : 'var(--muted)' }} />
                </button>
              ))}
            </div>
          </Field>
          <Field label="Título do evento" required>
            <input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Culto de Domingo — Noite" />
          </Field>
          <div className="grid c2" style={{ gap: 12 }}>
            <Field label="Data" required>
              <input className="input" type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
            </Field>
            <Field label="Local">
              <input className="input" value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} />
            </Field>
            <Field label="Início">
              <input className="input" type="time" value={draft.startTime} onChange={(e) => setDraft({ ...draft, startTime: e.target.value })} />
            </Field>
            <Field label="Término">
              <input className="input" type="time" value={draft.endTime} onChange={(e) => setDraft({ ...draft, endTime: e.target.value })} />
            </Field>
          </div>
          <Field label="Observações" hint="Aparece para toda a equipe escalada">
            <textarea className="textarea" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </>
  );
};
