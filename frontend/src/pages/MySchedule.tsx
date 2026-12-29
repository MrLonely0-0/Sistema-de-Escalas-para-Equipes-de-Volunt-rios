import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  MapPin,
  Music4,
  QrCode,
  Repeat2,
} from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { Avatar, Btn, Card, Chip, EmptyState, Modal, PageHead, ProgressBar, SectionTitle, StatusBadge } from '../components/ui';
import { formatDate, formatDateLong, formatRange, percent, todayISO } from '../lib/utils';

export const MySchedule: React.FC = () => {
  const { db, me, requestSwap } = useApp();
  const look = useLookups();
  const nav = useNavigate();
  const [swapTarget, setSwapTarget] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  const mine = useMemo(
    () =>
      db.events
        .flatMap((e) => e.slots.filter((s) => s.volunteerId === me?.id).map((s) => ({ event: e, slot: s })))
        .sort((a, b) => a.event.date.localeCompare(b.event.date)),
    [db.events, me?.id],
  );

  const upcoming = mine.filter((m) => m.event.date >= todayISO());
  const past = mine.filter((m) => m.event.date < todayISO()).reverse();
  const next = upcoming[0];

  if (!me) return null;

  return (
    <>
      <PageHead eyebrow="Minha agenda" title="Minhas escalas" subtitle="Tudo o que você precisa saber antes de servir, direto no celular.">
        <Btn variant="outline" icon={<CalendarDays size={15} />} onClick={() => nav('/app/disponibilidade')}>
          Informar disponibilidade
        </Btn>
      </PageHead>

      {next ? (
        <Card pad style={{ background: 'var(--grad-mesh), var(--surface)', marginBottom: 20 }}>
          <div className="row between wrap gap-16">
            <div className="row gap-16" style={{ minWidth: 260 }}>
              <div
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 20,
                  background: 'var(--primary)',
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                  textAlign: 'center',
                  flex: 'none',
                  boxShadow: 'var(--sh-primary)',
                }}
              >
                <div>
                  <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1 }}>{Number(next.event.date.slice(8, 10))}</div>
                  <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>{formatDateLong(next.event.date).split(' ')[1]}</div>
                </div>
              </div>
              <div>
                <div className="eyebrow">Próxima escala</div>
                <h2 className="h2 mt-4">{next.event.title}</h2>
                <div className="row gap-12 wrap tiny mt-8" style={{ fontWeight: 550 }}>
                  <span className="row gap-4">
                    <Clock3 size={12} /> {formatRange(next.event.startTime, next.event.endTime)}
                  </span>
                  <span className="row gap-4">
                    <MapPin size={12} /> {next.event.location}
                  </span>
                </div>
                <div className="row gap-6 mt-12">
                  <Chip tone="lilac" size="sm">
                    {look.role(next.slot.roleId)?.name}
                  </Chip>
                  <StatusBadge status={next.slot.status} />
                </div>
              </div>
            </div>
            <div className="row gap-8 wrap">
              <Btn variant="outline" icon={<QrCode size={15} />} onClick={() => nav(`/app/eventos/${next.event.id}`)}>
                Check-in
              </Btn>
              <Btn variant="outline" icon={<Repeat2 size={15} />} onClick={() => setSwapTarget(next.event.id)}>
                Pedir troca
              </Btn>
              <Btn variant="primary" onClick={() => nav(`/app/eventos/${next.event.id}`)}>
                Ver detalhes
              </Btn>
            </div>
          </div>

          {next.event.runSheet.length > 0 && (
            <div className="mt-20" style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}>
              <div className="tiny strong mb-12" style={{ color: 'var(--ink-2)' }}>
                Ordem do culto
              </div>
              <div className="row gap-12 wrap">
                {next.event.runSheet.map((r, i) => (
                  <div key={r.id} className="row gap-8" style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, padding: '8px 12px' }}>
                    <span className="chip sm" style={{ background: i === 0 ? 'var(--primary)' : 'var(--surface-3)', color: i === 0 ? 'var(--on-primary)' : 'var(--muted)' }}>
                      {r.time}
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 650 }}>{r.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      ) : (
        <Card style={{ marginBottom: 20 }}>
          <EmptyState
            icon={<CalendarDays size={24} />}
            title="Nenhuma escala futura"
            description="Envie sua disponibilidade para entrar nas próximas escalas."
            action={<Btn variant="primary" onClick={() => nav('/app/disponibilidade')}>Informar disponibilidade</Btn>}
          />
        </Card>
      )}

      <div className="grid side">
        <Card pad>
          <SectionTitle title="Próximos cultos" sub={`${upcoming.length} escalas confirmadas`} />
          <div className="col gap-6">
            {upcoming.slice(1).map(({ event, slot }) => (
              <div key={slot.id} className="row gap-12" style={{ padding: '11px 0', borderBottom: '1px solid var(--line)' }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--line)',
                    display: 'grid',
                    placeItems: 'center',
                    textAlign: 'center',
                    flex: 'none',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1 }}>{Number(event.date.slice(8, 10))}</div>
                    <div style={{ fontSize: 8, fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted)' }}>{formatDateLong(event.date).split(' ')[1]}</div>
                  </div>
                </div>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="strong truncate" style={{ fontSize: 13 }}>
                    {event.title}
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    {look.role(slot.roleId)?.name} · {formatRange(event.startTime, event.endTime)}
                  </div>
                </div>
                <div className="row gap-6">
                  <StatusBadge status={slot.status} />
                  <Btn size="xs" variant="outline" onClick={() => nav(`/app/eventos/${event.id}`)}>
                    Abrir
                  </Btn>
                </div>
              </div>
            ))}
            {upcoming.length <= 1 && <span className="tiny">Nenhuma outra escala futura.</span>}
          </div>
        </Card>

        <div className="col gap-16">
          <Card pad>
            <SectionTitle title="Meus números" />
            <div className="row between" style={{ fontSize: 12.5, padding: '5px 0' }}>
              <span className="muted">Presenças</span>
              <span className="strong" style={{ color: 'var(--success)' }}>{me.checkIns}</span>
            </div>
            <div className="row between" style={{ fontSize: 12.5, padding: '5px 0' }}>
              <span className="muted">Escalas no ano</span>
              <span className="strong">{mine.filter((m) => m.slot.status === 'checked_in').length}</span>
            </div>
            <div className="row between" style={{ fontSize: 12.5, padding: '5px 0' }}>
              <span className="muted">Pontualidade</span>
              <span className="strong">{Math.round((me.checkIns / Math.max(1, me.checkIns + me.absences)) * 100)}%</span>
            </div>
            <div className="mt-12">
              <ProgressBar value={percent(me.checkIns, me.checkIns + me.absences)} tone="mint" />
            </div>
          </Card>

          {next?.event.setlist.length ? (
            <Card pad>
              <SectionTitle title="Repertório do próximo culto" action={<Chip size="sm" tone="lilac"><Music4 size={12} /> {next.event.setlist.length}</Chip>} />
              <div className="col gap-8">
                {next.event.setlist.map((s) => (
                  <div className="row gap-8" key={s.id}>
                    <span className="key-badge" style={{ width: 28, height: 28, fontSize: 11 }}>
                      {s.key}
                    </span>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="strong truncate" style={{ fontSize: 12 }}>
                        {s.title}
                      </div>
                      <div className="tiny" style={{ fontWeight: 500 }}>
                        {s.artist}
                      </div>
                    </div>
                    {s.spotify && (
                      <a href={s.spotify} target="_blank" rel="noreferrer" className="icon-btn" style={{ width: 26, height: 26 }}>
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                ))}
              </div>
              <Btn variant="outline" size="sm" block className="mt-12" icon={<BookOpen size={14} />} onClick={() => nav('/app/repertorio')}>
                Abrir modo estante
              </Btn>
            </Card>
          ) : null}

          <Card pad>
            <SectionTitle title="Histórico recente" sub={`${past.length} cultos`} />
            <div className="col gap-8">
              {past.slice(0, 5).map(({ event, slot }) => (
                <div className="row between" key={slot.id} style={{ fontSize: 12 }}>
                  <div>
                    <div className="strong">{event.title}</div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {formatDate(event.date)} · {look.role(slot.roleId)?.name}
                    </div>
                  </div>
                  {slot.status === 'checked_in' ? (
                    <CheckCircle2 size={15} style={{ color: 'var(--success)' }} />
                  ) : (
                    <StatusBadge status={slot.status} />
                  )}
                </div>
              ))}
              {!past.length && <span className="tiny">Nenhum histórico ainda.</span>}
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={!!swapTarget}
        onClose={() => setSwapTarget(null)}
        title="Pedir troca"
        subtitle="Notificamos apenas quem tem a mesma função aprovada e está livre."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setSwapTarget(null)}>
              Cancelar
            </Btn>
            <Btn
              variant="primary"
              disabled={!reason}
              onClick={() => {
                const target = mine.find((m) => m.event.id === swapTarget);
                if (target) requestSwap(target.event.id, target.slot.id, reason);
                setSwapTarget(null);
                setReason('');
              }}
            >
              Enviar pedido
            </Btn>
          </>
        }
      >
        <textarea className="textarea" placeholder="Conte o motivo (imprevisto, viagem, saúde...)" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </>
  );
};
