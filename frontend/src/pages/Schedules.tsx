import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownToLine,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Printer,
  Sparkles,
  UserPlus,
  Wand2,
  X,
  Users,
  Search,
} from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { generateSchedule, rankCandidates, scheduleHealth } from '../lib/scheduler';
import {
  Avatar,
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
  cn,
  downloadFile,
  formatDateLong,
  formatRange,
  formatTime,
  monthKey,
  monthLabel,
  percent,
  shiftMonth,
  toCSV,
  todayISO,
} from '../lib/utils';
import { EventSlot, ID, ScheduleEvent } from '../lib/types';

interface Target {
  event: ScheduleEvent;
  slot: EventSlot;
}

export const Schedules: React.FC = () => {
  const { db, role, update, notify, assign, clearSlot } = useApp();
  const look = useLookups();
  const nav = useNavigate();
  const isManager = role === 'admin' || role === 'leader';

  const [month, setMonth] = useState(monthKey(todayISO()));
  const [depFilter, setDepFilter] = useState<string>('all');
  const [view, setView] = useState<'function' | 'person'>('function');
  const [genOpen, setGenOpen] = useState(false);
  const [genTemplates, setGenTemplates] = useState<ID[]>(db.templates.filter((t) => t.weekday !== null).map((t) => t.id));
  const [genResult, setGenResult] = useState<ReturnType<typeof generateSchedule> | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [query, setQuery] = useState('');

  const events = useMemo(
    () =>
      db.events
        .filter((e) => e.date.startsWith(month) && e.status !== 'cancelled')
        .filter((e) => depFilter === 'all' || e.departmentIds.includes(depFilter))
        .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)),
    [db.events, month, depFilter],
  );

  const rolesInEvents = useMemo(() => {
    const ids = new Set(events.flatMap((e) => e.slots.map((s) => s.roleId)));
    return db.roles.filter((r) => ids.has(r.id)).sort((a, b) => {
      const da = db.departments.findIndex((d) => d.id === a.departmentId);
      const dbb = db.departments.findIndex((d) => d.id === b.departmentId);
      return da - dbb || a.name.localeCompare(b.name);
    });
  }, [db.roles, db.departments, events]);

  const health = scheduleHealth(db, month);

  const slotAt = (evt: ScheduleEvent, roleId: ID) => evt.slots.filter((s) => s.roleId === roleId);

  const runGeneration = () => {
    const draft: typeof db = JSON.parse(JSON.stringify(db));
    const stats = generateSchedule(draft, month, genTemplates);
    update((d) => {
      d.events = draft.events;
    });
    setGenResult(stats);
    notify('Escala gerada! Revise e publique.', 'success');
  };

  const candidates = target ? rankCandidates(db, target.event, target.slot) : [];
  const filteredCandidates = candidates.filter((c) => c.volunteer.name.toLowerCase().includes(query.toLowerCase()));

  const exportCSV = () => {
    const rows: (string | number)[][] = [['Data', 'Culto', 'Horário', 'Departamento', 'Função', 'Voluntário', 'Status']];
    events.forEach((e) => {
      e.slots.forEach((s) => {
        rows.push([
          e.date.split('-').reverse().join('/'),
          e.title,
          formatRange(e.startTime, e.endTime),
          look.dep(s.departmentId)?.name || '',
          look.role(s.roleId)?.name || '',
          look.vol(s.volunteerId)?.name || 'VAGA ABERTA',
          s.status,
        ]);
      });
    });
    downloadFile(`escala-${month}.csv`, toCSV(rows));
    notify('Planilha exportada em CSV');
  };

  return (
    <>
      <PageHead
        eyebrow="Escalas"
        title="Escala do mês"
        subtitle="Veja toda a igreja em uma grade só, complete vagas e publique para a equipe."
      >
        <div className="row gap-4">
          <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mês anterior">
            <ChevronLeft size={18} />
          </button>
          <span className="chip lg" style={{ background: 'var(--surface)', border: '1px solid var(--line)', minWidth: 150, justifyContent: 'center' }}>
            <CalendarDays size={14} /> {monthLabel(month)}
          </span>
          <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Próximo mês">
            <ChevronRight size={18} />
          </button>
        </div>
        <Btn variant="outline" icon={<ArrowDownToLine size={15} />} onClick={exportCSV}>
          Exportar
        </Btn>
        <Btn variant="outline" icon={<Printer size={15} />} onClick={() => window.print()}>
          Imprimir
        </Btn>
        {isManager && (
          <Btn variant="primary" icon={<Wand2 size={16} />} onClick={() => setGenOpen(true)}>
            Gerar escala automática
          </Btn>
        )}
      </PageHead>

      {/* Resumo */}
      <Card pad-sm style={{ marginBottom: 16 }}>
        <div className="row between wrap gap-16">
          <div className="row gap-20 wrap">
            <div>
              <div className="tiny" style={{ fontWeight: 600 }}>
                Cobertura
              </div>
              <div className="row gap-8">
                <span className="strong" style={{ fontSize: 20 }}>
                  {health.coverage}%
                </span>
                <div style={{ width: 110 }}>
                  <ProgressBar value={health.coverage} tone={health.coverage > 90 ? 'mint' : 'default'} height={6} />
                </div>
              </div>
            </div>
            <div>
              <div className="tiny" style={{ fontWeight: 600 }}>
                Vagas
              </div>
              <div className="strong" style={{ fontSize: 20 }}>
                {health.filled}/{health.slots}
              </div>
            </div>
            <div>
              <div className="tiny" style={{ fontWeight: 600 }}>
                Em aberto
              </div>
              <div className="strong" style={{ fontSize: 20, color: health.open ? 'var(--accent-600)' : 'var(--success)' }}>
                {health.open}
              </div>
            </div>
            <div>
              <div className="tiny" style={{ fontWeight: 600 }}>
                Confirmados
              </div>
              <div className="strong" style={{ fontSize: 20 }}>
                {health.slots - health.open}
              </div>
            </div>
          </div>
          <div className="row gap-8 wrap">
            <Segmented
              options={[
                { id: 'function', label: 'Por função' },
                { id: 'person', label: 'Por pessoa' },
              ]}
              value={view}
              onChange={(v) => setView(v as 'function' | 'person')}
            />
            <select className="select" style={{ width: 190, minHeight: 36, height: 36, padding: '0 34px 0 12px' }} value={depFilter} onChange={(e) => setDepFilter(e.target.value)}>
              <option value="all">Todos os ministérios</option>
              {db.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* Grade */}
      <Card style={{ overflow: 'hidden' }}>
        {events.length === 0 ? (
          <EmptyState
            icon={<CalendarDays size={24} />}
            title="Nenhum culto neste mês"
            description="Crie os eventos do mês ou use a escala automática com os templates de culto."
            action={
              isManager && (
                <div className="row gap-8">
                  <Btn variant="outline" onClick={() => nav('/app/eventos')}>
                    Criar evento
                  </Btn>
                  <Btn variant="primary" icon={<Sparkles size={15} />} onClick={() => setGenOpen(true)}>
                    Gerar escala
                  </Btn>
                </div>
              )
            }
          />
        ) : view === 'function' ? (
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 900 }}>
              <thead>
                <tr>
                  <th style={{ position: 'sticky', left: 0, zIndex: 2, minWidth: 220, background: 'var(--surface-2)' }}>Função</th>
                  {events.map((e) => (
                    <th key={e.id} style={{ minWidth: 148, textAlign: 'center' }}>
                      <button
                        onClick={() => nav(`/app/eventos/${e.id}`)}
                        style={{ background: 'none', border: 0, padding: 0, textAlign: 'center', width: '100%' }}
                      >
                        <div className="strong" style={{ fontSize: 12, color: 'var(--ink)' }}>
                          {formatDateLong(e.date)}
                        </div>
                        <div className="tiny" style={{ fontWeight: 500, textTransform: 'none', letterSpacing: 0 }}>
                          {formatTime(e.startTime)} · {e.title.replace('Culto de ', '')}
                        </div>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rolesInEvents.map((r) => {
                  const dep = look.dep(r.departmentId);
                  return (
                    <tr key={r.id}>
                      <td style={{ position: 'sticky', left: 0, background: 'var(--surface)', zIndex: 1 }}>
                        <div className="row gap-8">
                          <span style={{ width: 4, height: 22, borderRadius: 4, background: r.color, flex: 'none' }} />
                          <div>
                            <div className="strong" style={{ fontSize: 12.5, color: 'var(--ink)' }}>
                              {r.name}
                            </div>
                            <div className="tiny" style={{ fontWeight: 500 }}>
                              {dep?.name}
                            </div>
                          </div>
                        </div>
                      </td>
                      {events.map((e) => {
                        const slots = slotAt(e, r.id);
                        if (!slots.length)
                          return (
                            <td key={e.id} style={{ textAlign: 'center', color: 'var(--muted-2)' }}>
                              —
                            </td>
                          );
                        return (
                          <td key={e.id} style={{ padding: 8 }}>
                            <div className="col gap-4">
                              {slots.map((slot) => {
                                const vol = look.vol(slot.volunteerId);
                                return (
                                  <button
                                    key={slot.id}
                                    onClick={() => isManager && setTarget({ event: e, slot })}
                                    className={cn('chip', slot.volunteerId ? 'primary' : 'rose')}
                                    style={{
                                      height: 'auto',
                                      padding: '5px 8px',
                                      width: '100%',
                                      justifyContent: 'flex-start',
                                      gap: 6,
                                      cursor: isManager ? 'pointer' : 'default',
                                      fontWeight: 600,
                                    }}
                                    title={vol ? `${vol.name} · ${slot.status}` : 'Vaga aberta'}
                                  >
                                    {vol ? (
                                      <>
                                        <Avatar name={vol.name} color={vol.avatarColor} size={18} />
                                        <span className="truncate" style={{ maxWidth: 92 }}>
                                          {vol.name.split(' ')[0]} {vol.name.split(' ')[1]?.[0]}.
                                        </span>
                                        {slot.status === 'confirmed' && <Check size={12} style={{ marginLeft: 'auto' }} />}
                                      </>
                                    ) : (
                                      <>
                                        <UserPlus size={12} /> Escalar
                                      </>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 900 }}>
              <thead>
                <tr>
                  <th style={{ position: 'sticky', left: 0, zIndex: 2, minWidth: 220, background: 'var(--surface-2)' }}>Voluntário</th>
                  {events.map((e) => (
                    <th key={e.id} style={{ minWidth: 140, textAlign: 'center' }}>
                      <div className="strong" style={{ fontSize: 12, color: 'var(--ink)' }}>
                        {formatDateLong(e.date)}
                      </div>
                      <div className="tiny" style={{ fontWeight: 500, textTransform: 'none', letterSpacing: 0 }}>
                        {formatTime(e.startTime)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {db.volunteers
                  .filter((v) => v.status === 'active')
                  .filter((v) => depFilter === 'all' || v.departmentIds.includes(depFilter))
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((v) => {
                    const hasAny = events.some((e) => e.slots.some((s) => s.volunteerId === v.id));
                    if (!hasAny) return null;
                    return (
                      <tr key={v.id}>
                        <td style={{ position: 'sticky', left: 0, background: 'var(--surface)', zIndex: 1 }}>
                          <div className="row gap-8">
                            <Avatar name={v.name} color={v.avatarColor} size={28} />
                            <div>
                              <div className="strong" style={{ fontSize: 12.5, color: 'var(--ink)' }}>
                                {v.name}
                              </div>
                              <div className="tiny" style={{ fontWeight: 500 }}>
                                {v.roles.map((r) => look.role(r.roleId)?.name).slice(0, 2).join(' · ')}
                              </div>
                            </div>
                          </div>
                        </td>
                        {events.map((e) => {
                          const slot = e.slots.find((s) => s.volunteerId === v.id);
                          return (
                            <td key={e.id} style={{ textAlign: 'center' }}>
                              {slot ? (
                                <button
                                  onClick={() => isManager && setTarget({ event: e, slot })}
                                  className="chip sm"
                                  style={{ background: look.role(slot.roleId)?.color + '22', color: look.role(slot.roleId)?.color, fontWeight: 700, border: 0 }}
                                >
                                  {look.role(slot.roleId)?.name}
                                </button>
                              ) : (
                                <span style={{ color: 'var(--muted-2)' }}>—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="row gap-8 mt-12 wrap">
        <Chip tone="lilac" size="sm">
          <span style={{ width: 6, height: 6, borderRadius: 9, background: 'var(--primary)' }} /> Escalado
        </Chip>
        <Chip tone="rose" size="sm">
          <span style={{ width: 6, height: 6, borderRadius: 9, background: 'var(--danger)' }} /> Vaga aberta
        </Chip>
        <span className="tiny" style={{ fontWeight: 500 }}>
          Clique em um nome para trocar o voluntário.
        </span>
      </div>

      {/* Modal gerar escala */}
      <Modal
        open={genOpen}
        onClose={() => {
          setGenOpen(false);
          setGenResult(null);
        }}
        title="Gerar escala automática"
        subtitle={`O motor cruza vagas, disponibilidade, aptidão e carga — ${monthLabel(month)}`}
        footer={
          genResult ? (
            <>
              <Btn variant="outline" onClick={() => setGenResult(null)}>
                Gerar novamente
              </Btn>
              <Btn
                variant="primary"
                onClick={() => {
                  setGenOpen(false);
                  setGenResult(null);
                  nav('/app/escalas');
                }}
              >
                Ver escala
              </Btn>
            </>
          ) : (
            <>
              <Btn variant="ghost" onClick={() => setGenOpen(false)}>
                Cancelar
              </Btn>
              <Btn variant="primary" icon={<Wand2 size={15} />} onClick={runGeneration} disabled={!genTemplates.length}>
                Gerar escala
              </Btn>
            </>
          )
        }
      >
        {!genResult ? (
          <div className="col gap-16">
            <div className="card pad-sm" style={{ background: 'var(--primary-050)', border: '1px solid var(--primary-100)' }}>
              <div className="row gap-8 strong" style={{ fontSize: 12.5, color: 'var(--primary-700)' }}>
                <Sparkles size={15} /> O que o algoritmo respeita
              </div>
              <div className="col gap-6 mt-8">
                {[
                  'Disponibilidade declarada por cada voluntário',
                  'Aptidão técnica para a função',
                  'Bloqueio de conflito de horário entre ministérios',
                  'Equilíbrio de carga (saúde da escala)',
                ].map((t) => (
                  <div className="row gap-6" key={t} style={{ fontSize: 12, color: 'var(--primary-700)' }}>
                    <Check size={13} /> {t}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="strong" style={{ fontSize: 12.5, marginBottom: 8 }}>
                Templates a gerar
              </div>
              <div className="col gap-8">
                {db.templates
                  .filter((t) => t.weekday !== null)
                  .map((t) => {
                    const on = genTemplates.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        onClick={() => setGenTemplates((prev) => (on ? prev.filter((x) => x !== t.id) : [...prev, t.id]))}
                        className="row between"
                        style={{
                          border: `1px solid ${on ? 'var(--primary)' : 'var(--line)'}`,
                          background: on ? 'var(--primary-050)' : 'var(--surface)',
                          borderRadius: 14,
                          padding: '11px 14px',
                          textAlign: 'left',
                        }}
                      >
                        <div>
                          <div className="strong" style={{ fontSize: 13 }}>
                            {t.name}
                          </div>
                          <div className="tiny" style={{ fontWeight: 500 }}>
                            {t.recurrence} · {t.slots.reduce((a, s) => a + s.quantity, 0)} vagas
                          </div>
                        </div>
                        <span
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: 6,
                            background: on ? 'var(--primary)' : 'transparent',
                            border: on ? 0 : '1.5px solid var(--line-strong)',
                            display: 'grid',
                            placeItems: 'center',
                            color: '#fff',
                          }}
                        >
                          {on && <Check size={13} strokeWidth={3} />}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>

            <Field label="Equilíbrio de carga" hint={`${db.settings.autoScheduleBalance}% — quanto maior, mais o motor distribui as datas`}>
              <input
                type="range"
                min={0}
                max={100}
                value={db.settings.autoScheduleBalance}
                onChange={(e) =>
                  update((draft) => {
                    draft.settings.autoScheduleBalance = Number(e.target.value);
                  })
                }
              />
            </Field>
          </div>
        ) : (
          <div className="col gap-16">
            <div className="row center" style={{ flexDirection: 'column', gap: 8, padding: '8px 0' }}>
              <div
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: 20,
                  background: 'var(--mint)',
                  color: 'var(--mint-ink)',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <Check size={30} strokeWidth={3} />
              </div>
              <h3 className="h2">Escala gerada!</h3>
              <p className="sub" style={{ fontSize: 12.5, textAlign: 'center' }}>
                Revise as vagas em aberto e publique quando estiver tudo certo.
              </p>
            </div>
            <div className="grid c2" style={{ gap: 10 }}>
              {[
                ['Cultos criados', genResult.created],
                ['Vagas preenchidas', genResult.filled],
                ['Vagas em aberto', genResult.open],
                ['Conflitos evitados', genResult.conflictsAvoided],
              ].map(([l, v]) => (
                <div key={l as string} className="card pad-sm" style={{ background: 'var(--surface-2)' }}>
                  <div className="strong" style={{ fontSize: 22 }}>
                    {v as number}
                  </div>
                  <div className="tiny" style={{ fontWeight: 600 }}>
                    {l as string}
                  </div>
                </div>
              ))}
            </div>
            <div className="card pad-sm" style={{ background: 'var(--warning-bg)' }}>
              <div className="row gap-8" style={{ fontSize: 12, color: 'var(--warning)' }}>
                <AlertTriangle size={14} />
                {genResult.open > 0
                  ? `${genResult.open} vagas continuam abertas por falta de voluntários disponíveis. Convide novas pessoas ou ajuste a disponibilidade.`
                  : 'Todas as vagas foram preenchidas com voluntários aptos e disponíveis.'}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal escolher voluntário */}
      <Modal
        open={!!target}
        onClose={() => {
          setTarget(null);
          setQuery('');
        }}
        title={target ? look.role(target.slot.roleId)?.name : ''}
        subtitle={
          target
            ? `${target.event.title} · ${formatDateLong(target.event.date)} · ${formatRange(target.event.startTime, target.event.endTime)}`
            : ''
        }
        wide
        footer={
          target?.slot.volunteerId ? (
            <>
              <Btn variant="danger" onClick={() => { clearSlot(target.event.id, target.slot.id); setTarget(null); }}>
                <X size={15} /> Liberar vaga
              </Btn>
              <Btn variant="primary" onClick={() => setTarget(null)}>
                Concluir
              </Btn>
            </>
          ) : (
            <Btn variant="ghost" onClick={() => setTarget(null)}>
              Fechar
            </Btn>
          )
        }
      >
        {target && (
          <>
            <div className="row gap-8 mb-12">
              <div className="input-icon grow">
                <Search size={16} />
                <input className="input" placeholder="Buscar voluntário..." value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <Chip tone="lilac">{candidates.filter((c) => c.recommended).length} recomendados</Chip>
            </div>
            <div className="col gap-6" style={{ maxHeight: 420, overflowY: 'auto' }}>
              {filteredCandidates.map((c) => (
                <div
                  key={c.volunteer.id}
                  className="row gap-10 card-hover"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 14,
                    border: `1px solid ${c.recommended ? 'var(--line)' : 'var(--surface-3)'}`,
                    background: c.recommended ? 'var(--surface)' : 'var(--surface-2)',
                    opacity: c.recommended ? 1 : 0.72,
                  }}
                >
                  <Avatar name={c.volunteer.name} color={c.volunteer.avatarColor} size={36} status={c.available && !c.conflict} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="row gap-6">
                      <span className="strong" style={{ fontSize: 13 }}>
                        {c.volunteer.name}
                      </span>
                      {c.volunteer.id === target.slot.volunteerId && <Chip tone="primary" size="sm">escalado</Chip>}
                    </div>
                    <div className="row gap-4 wrap mt-4">
                      {c.reasons.slice(0, 3).map((r) => (
                        <span
                          key={r}
                          className="tiny"
                          style={{
                            fontWeight: 600,
                            fontSize: 10.5,
                            padding: '1px 7px',
                            borderRadius: 999,
                            background: r.startsWith('Apto') ? 'var(--mint)' : r.includes('Já escalado') || r.includes('Indisponível') || r.includes('Sem aptidão') ? 'var(--rose)' : 'var(--surface-3)',
                            color: r.startsWith('Apto') ? 'var(--mint-ink)' : r.includes('Já escalado') || r.includes('Indisponível') || r.includes('Sem aptidão') ? 'var(--rose-ink)' : 'var(--muted)',
                          }}
                        >
                          {r}
                        </span>
                      ))}
                      <span className="tiny" style={{ fontWeight: 500 }}>
                        {c.load}x no mês
                      </span>
                    </div>
                  </div>
                  <div className="col" style={{ alignItems: 'flex-end', gap: 4 }}>
                    <span className="tiny strong" style={{ color: 'var(--muted)' }}>
                      score {c.score}
                    </span>
                    <Btn
                      size="sm"
                      variant={c.recommended ? 'primary' : 'outline'}
                      onClick={() => {
                        assign(target.event.id, target.slot.id, c.volunteer.id);
                        setTarget(null);
                        setQuery('');
                      }}
                    >
                      Escalar
                    </Btn>
                  </div>
                </div>
              ))}
              {filteredCandidates.length === 0 && (
                <EmptyState icon={<Users size={22} />} title="Nenhum voluntário encontrado" description="Ajuste a busca ou cadastre novos voluntários." />
              )}
            </div>
          </>
        )}
      </Modal>
    </>
  );
};
