import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  MessageCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  ListMusic,
  MapPin,
  Music4,
  Pencil,
  Plus,
  QrCode,
  Repeat2,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
  BookOpen,
  CircleDot,
  ClipboardList,
} from 'lucide-react';
import QRCodeLib from 'qrcode';
import { useApp, useLookups } from '../lib/store';
import { WhatsAppSheet } from '../components/WhatsAppSheet';
import { messageSchedule } from '../lib/whatsapp';
import { rankCandidates } from '../lib/scheduler';
import {
  Avatar,
  AvatarStack,
  Btn,
  Card,
  Chip,
  Drawer,
  EmptyState,
  Field,
  Modal,
  ProgressBar,
  SectionTitle,
  StatusBadge,
  Tabs,
} from '../components/ui';
import {
  formatDateLong,
  formatRange,
  formatTime,
  minutesToTime,
  percent,
  timeToMinutes,
  todayISO,
  uid,
} from '../lib/utils';
import { EventSlot, ID, Song } from '../lib/types';

export const EventDetail: React.FC = () => {
  const { eventId } = useParams();
  const nav = useNavigate();
  const { db, me, role, assign, clearSlot, setSlotStatus, publishEvent, updateEvent, requestSwap, setSetlist, setRunSheet, duplicateEvent, deleteEvent, notify } = useApp();
  const look = useLookups();
  const isManager = role === 'admin' || role === 'leader';
  const event = db.events.find((e) => e.id === eventId);
  const [tab, setTab] = useState('slots');
  const [target, setTarget] = useState<EventSlot | null>(null);
  const [qr, setQr] = useState<string>('');
  const [songPicker, setSongPicker] = useState(false);
  const [lyricsSong, setLyricsSong] = useState<Song | null>(null);
  const [runOpen, setRunOpen] = useState(false);
  const [swapSlot, setSwapSlot] = useState<EventSlot | null>(null);
  const [swapReason, setSwapReason] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [waOpen, setWaOpen] = useState(false);

  const [runDraft, setRunDraft] = useState({ time: '19:00', title: '', minutes: 10, owner: '' });
  const [editDraft, setEditDraft] = useState({ title: '', date: '', startTime: '', endTime: '', location: '', notes: '' });

  useEffect(() => {
    if (event) {
      setEditDraft({
        title: event.title,
        date: event.date,
        startTime: event.startTime,
        endTime: event.endTime,
        location: event.location,
        notes: event.notes,
      });
    }
  }, [event?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const url = `${window.location.origin}${import.meta.env.BASE_URL}app/eventos/${eventId}?checkin=1`;
    QRCodeLib.toDataURL(url, { width: 320, margin: 1, color: { dark: '#042120', light: '#FFFFFF' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, [eventId]);

  const byDepartment = useMemo(() => {
    if (!event) return [];
    return db.departments
      .map((dep) => ({
        dep,
        slots: event.slots.filter((s) => s.departmentId === dep.id),
      }))
      .filter((g) => g.slots.length > 0);
  }, [db.departments, event]);

  if (!event) {
    return (
      <Card>
        <EmptyState icon={<CalendarDays size={24} />} title="Evento não encontrado" action={<Btn onClick={() => nav('/app/eventos')}>Voltar aos eventos</Btn>} />
      </Card>
    );
  }

  const filled = event.slots.filter((s) => s.volunteerId).length;
  const total = event.slots.length;
  const confirmed = event.slots.filter((s) => s.status === 'confirmed').length;
  const checked = event.slots.filter((s) => s.status === 'checked_in').length;
  const isPast = event.date < todayISO();
  const candidates = target ? rankCandidates(db, event, target) : [];

  const addRunItem = () => {
    if (!runDraft.title) return;
    const items = [...event.runSheet, { id: uid('rs'), ...runDraft }].sort((a, b) => a.time.localeCompare(b.time));
    setRunSheet(event.id, items);
    setRunOpen(false);
    setRunDraft({ time: '19:00', title: '', minutes: 10, owner: '' });
    notify('Roteiro atualizado', 'success');
  };

  const totalDuration = event.runSheet.reduce((a, r) => a + r.minutes, 0);

  return (
    <>
      <button className="btn btn-ghost btn-sm" onClick={() => nav('/app/eventos')} style={{ marginBottom: 12 }}>
        <ArrowLeft size={15} /> Eventos
      </button>

      <Card pad style={{ background: 'var(--grad-mesh), var(--surface)', marginBottom: 18 }}>
        <div className="row between wrap gap-16">
          <div style={{ minWidth: 260 }}>
            <div className="row gap-8 wrap mb-8">
              <StatusBadge status={event.status} />
              {event.isSpecial && <Chip tone="peach" size="sm">evento especial</Chip>}
              <Chip size="sm">{formatDateLong(event.date)}</Chip>
            </div>
            <h1 style={{ fontSize: 26 }}>{event.title}</h1>
            <div className="row gap-12 wrap mt-8 tiny" style={{ fontWeight: 550 }}>
              <span className="row gap-4">
                <Clock3 size={13} /> {formatRange(event.startTime, event.endTime)}
              </span>
              <span className="row gap-4">
                <MapPin size={13} /> {event.location}
              </span>
              <span className="row gap-4">
                <Users size={13} /> {filled}/{total} vagas preenchidas
              </span>
            </div>
            <div className="row gap-6 wrap mt-12">
              {event.departmentIds.map((d) => (
                <span key={d} className="chip sm" style={{ background: look.dep(d)?.color + '16', color: look.dep(d)?.color }}>
                  {look.dep(d)?.name}
                </span>
              ))}
            </div>
          </div>
          <div className="col gap-8" style={{ alignItems: 'flex-end' }}>
            <div className="row gap-8 wrap">
              {isManager && (
                <Btn variant="outline" icon={<Pencil size={15} />} onClick={() => setEditOpen(true)}>
                  Editar
                </Btn>
              )}
              <Btn variant="outline" icon={<Copy size={15} />} onClick={() => duplicateEvent(event.id)}>
                Duplicar
              </Btn>
              {isManager && event.status !== 'published' && (
                <Btn
                  variant="primary"
                  icon={<Send size={15} />}
                  onClick={() => {
                    publishEvent(event.id);
                    setWaOpen(true);
                  }}
                >
                  Publicar escala
                </Btn>
              )}
              {event.status === 'published' && (
                <>
                  <Chip tone="mint" size="lg">
                    <CheckCircle2 size={14} /> Escala publicada
                  </Chip>
                  <Btn variant="outline" icon={<MessageCircle size={15} />} onClick={() => setWaOpen(true)}>
                    Avisar no WhatsApp
                  </Btn>
                </>
              )}
            </div>
            <div style={{ width: 220 }}>
              <div className="row between mb-8">
                <span className="tiny strong">Cobertura</span>
                <span className="tiny strong">{percent(filled, total)}%</span>
              </div>
              <ProgressBar value={percent(filled, total)} tone={filled === total ? 'mint' : 'default'} />
              <div className="row gap-8 mt-8">
                <span className="tiny" style={{ fontWeight: 550 }}>
                  {confirmed} confirmados · {checked} presentes
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <Tabs
        tabs={[
          { id: 'slots', label: 'Escalação', icon: <Users size={15} />, count: total },
          { id: 'run', label: 'Roteiro', icon: <ClipboardList size={15} />, count: event.runSheet.length },
          { id: 'songs', label: 'Repertório', icon: <Music4 size={15} />, count: event.setlist.length },
          { id: 'checkin', label: 'Check-in', icon: <QrCode size={15} />, count: checked },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'slots' && (
        <div className="grid side mt-20">
          <div className="col gap-16">
            {byDepartment.map(({ dep, slots }) => {
              const depFilled = slots.filter((s) => s.volunteerId).length;
              return (
                <Card key={dep.id} pad-sm>
                  <div className="row between" style={{ padding: '4px 6px 10px' }}>
                    <div className="row gap-8">
                      <span style={{ width: 8, height: 8, borderRadius: 9, background: dep.color }} />
                      <span className="strong" style={{ fontSize: 13 }}>
                        {dep.name}
                      </span>
                      <span className="tiny" style={{ fontWeight: 500 }}>
                        {depFilled}/{slots.length}
                      </span>
                    </div>
                  </div>
                  <div className="list">
                    {slots.map((slot) => {
                      const vol = look.vol(slot.volunteerId);
                      const roleInfo = look.role(slot.roleId);
                      return (
                        <div className="list-row" key={slot.id} style={{ padding: '10px 6px' }}>
                          <div style={{ width: 3, height: 32, borderRadius: 4, background: roleInfo?.color, flex: 'none' }} />
                          <div className="grow" style={{ minWidth: 0 }}>
                            <div className="strong" style={{ fontSize: 13 }}>
                              {roleInfo?.name}
                            </div>
                            <div className="tiny" style={{ fontWeight: 500 }}>
                              {slot.status === 'checked_in'
                                ? `Check-in às ${slot.checkedInAt ? new Date(slot.checkedInAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}`
                                : slot.status === 'confirmed'
                                  ? 'Confirmado pelo voluntário'
                                  : slot.volunteerId
                                    ? 'Aguardando confirmação'
                                    : 'Vaga em aberto'}
                            </div>
                          </div>
                          {vol ? (
                            <div className="row gap-8">
                              <button className="row gap-8" onClick={() => nav(`/app/voluntarios/${vol.id}`)} style={{ border: 0, background: 'none' }}>
                                <Avatar name={vol.name} color={vol.avatarColor} size={30} />
                                <span className="strong hide-mobile" style={{ fontSize: 12.5 }}>
                                  {vol.name.split(' ').slice(0, 2).join(' ')}
                                </span>
                              </button>
                              <StatusBadge status={slot.status} />
                              {isManager && (
                                <div className="row gap-4">
                                  {slot.status !== 'confirmed' && slot.status !== 'checked_in' && (
                                    <button className="icon-btn" style={{ width: 30, height: 30 }} title="Confirmar" onClick={() => setSlotStatus(event.id, slot.id, 'confirmed')}>
                                      <Check size={14} />
                                    </button>
                                  )}
                                  <button className="icon-btn" style={{ width: 30, height: 30 }} title="Trocar" onClick={() => setTarget(slot)}>
                                    <Repeat2 size={14} />
                                  </button>
                                  <button className="icon-btn" style={{ width: 30, height: 30 }} title="Liberar vaga" onClick={() => clearSlot(event.id, slot.id)}>
                                    <X size={14} />
                                  </button>
                                </div>
                              )}
                              {!isManager && slot.volunteerId === me?.id && (
                                <Btn size="xs" variant="outline" onClick={() => { setSwapSlot(slot); setSwapReason(''); }}>
                                  Pedir troca
                                </Btn>
                              )}
                            </div>
                          ) : (
                            <div className="row gap-8">
                              <Chip tone="rose" size="sm">
                                vaga aberta
                              </Chip>
                              {isManager ? (
                                <Btn size="xs" variant="primary" icon={<UserPlus size={13} />} onClick={() => setTarget(slot)}>
                                  Escalar
                                </Btn>
                              ) : (
                                me?.roles.some((r) => r.roleId === slot.roleId) && (
                                  <Btn size="xs" variant="accent" icon={<Check size={13} />} onClick={() => assign(event.id, slot.id, me.id)}>
                                    Quero servir
                                  </Btn>
                                )
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Equipe escalada" sub={`${new Set(event.slots.filter((s) => s.volunteerId).map((s) => s.volunteerId)).size} pessoas`} />
              <div className="row wrap gap-8">
                <AvatarStack
                  people={event.slots
                    .filter((s) => s.volunteerId)
                    .map((s) => {
                      const v = look.vol(s.volunteerId);
                      return { name: v?.name || '', color: v?.avatarColor };
                    })}
                  size={34}
                  max={12}
                />
              </div>
              <div className="mt-16 col gap-8">
                {byDepartment.slice(0, 4).map(({ dep, slots }) => (
                  <div key={dep.id}>
                    <div className="row between mb-8">
                      <span className="tiny strong" style={{ color: 'var(--ink-2)' }}>
                        {dep.name}
                      </span>
                      <span className="tiny" style={{ fontWeight: 600 }}>
                        {slots.filter((s) => s.volunteerId).length}/{slots.length}
                      </span>
                    </div>
                    <ProgressBar value={percent(slots.filter((s) => s.volunteerId).length, slots.length)} height={5} />
                  </div>
                ))}
              </div>
            </Card>

            {event.notes && (
              <Card pad style={{ background: 'var(--gold)' }}>
                <div className="row gap-8 strong" style={{ color: 'var(--gold-ink)', fontSize: 12.5 }}>
                  <CircleDot size={14} /> Observações para a equipe
                </div>
                <p style={{ color: 'var(--gold-ink)', fontSize: 12.5, marginTop: 6, lineHeight: 1.6 }}>{event.notes}</p>
              </Card>
            )}

            <Card pad>
              <SectionTitle title="Mensagens automáticas" />
              <div className="col gap-10">
                {[
                  ['24h antes', 'Lembrete no WhatsApp e push para todos os escalados'],
                  ['No dia', 'QR Code de check-in liberado 40 min antes'],
                  ['Pós-culto', 'Agradecimento + pesquisa de como foi'],
                ].map(([t, d], i) => (
                  <div className="row gap-10" key={t}>
                    <span className="chip sm mint" style={{ minWidth: 66, justifyContent: 'center' }}>
                      {t}
                    </span>
                    <span className="tiny grow" style={{ fontWeight: 500 }}>
                      {d}
                    </span>
                    {i === 0 && <Send size={13} style={{ color: 'var(--success)' }} />}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'run' && (
        <div className="grid side mt-20">
          <Card pad>
            <SectionTitle
              title="Ordem do culto"
              sub={`${formatTime(event.startTime)} às ${formatTime(event.endTime)} · ${totalDuration} min de roteiro`}
              action={isManager ? <Btn size="sm" variant="soft" icon={<Plus size={14} />} onClick={() => setRunOpen(true)}>Adicionar</Btn> : undefined}
            />
            {event.runSheet.length === 0 ? (
              <EmptyState icon={<ClipboardList size={22} />} title="Roteiro vazio" description="Adicione os momentos do culto para a equipe acompanhar em tempo real." />
            ) : (
              <div style={{ position: 'relative', paddingLeft: 26 }}>
                <div style={{ position: 'absolute', left: 7, top: 8, bottom: 8, width: 2, background: 'var(--line)' }} />
                {event.runSheet.map((item, i) => (
                  <div key={item.id} style={{ position: 'relative', paddingBottom: 18 }}>
                    <span
                      style={{
                        position: 'absolute',
                        left: -26,
                        top: 3,
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        background: i === 0 ? 'var(--primary)' : 'var(--surface)',
                        border: `2.5px solid ${i === 0 ? 'var(--primary)' : 'var(--line-strong)'}`,
                      }}
                    />
                    <div className="row between gap-12">
                      <div>
                        <div className="row gap-8">
                          <span className="mono strong" style={{ fontSize: 13, color: 'var(--primary)' }}>
                            {item.time}
                          </span>
                          <span className="strong" style={{ fontSize: 13 }}>
                            {item.title}
                          </span>
                        </div>
                        <div className="tiny mt-4" style={{ fontWeight: 500 }}>
                          {item.minutes} min {item.owner ? `· ${item.owner}` : ''}
                        </div>
                      </div>
                      <span className="tiny" style={{ fontWeight: 500 }}>
                        até {minutesToTime(timeToMinutes(item.time) + item.minutes)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <div className="col gap-16">
            <Card pad style={{ background: 'var(--surface-2)' }}>
              <div className="row gap-8 primary strong" style={{ fontSize: 12.5 }}>
                <Clock3 size={14} /> Ensaio e chegada
              </div>
              <div className="col gap-8 mt-12">
                {[
                  ['Passagem de som', '1h antes'],
                  ['Oração da equipe', '20 min antes'],
                  ['Briefing da liderança', '15 min antes'],
                ].map(([a, b]) => (
                  <div className="row between" key={a} style={{ fontSize: 12.5 }}>
                    <span style={{ color: 'var(--ink-2)' }}>{a}</span>
                    <span className="strong">{b}</span>
                  </div>
                ))}
              </div>
            </Card>
            <Card pad>
              <SectionTitle title="Quem vê o roteiro" />
              <p className="sub" style={{ fontSize: 12.5 }}>
                Todos os escalados recebem o roteiro no celular e no WhatsApp. Palco, som, projeção e recepção ficam
                sincronizados em tempo real.
              </p>
              <div className="row gap-6 mt-12 wrap">
                <Chip size="sm" tone="mint">Push</Chip>
                <Chip size="sm" tone="mint">WhatsApp</Chip>
                <Chip size="sm" tone="lilac">Modo palco</Chip>
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'songs' && (
        <div className="grid side mt-20">
          <Card pad>
            <SectionTitle
              title="Repertório do culto"
              sub={`${event.setlist.length} músicas · tom oficial definido pela liderança`}
              action={isManager ? <Btn size="sm" variant="soft" icon={<Plus size={14} />} onClick={() => setSongPicker(true)}>Adicionar música</Btn> : undefined}
            />
            {event.setlist.length === 0 ? (
              <EmptyState icon={<ListMusic size={22} />} title="Nenhuma música no repertório" description="Adicione músicas para os músicos verem cifra, tom e referência." />
            ) : (
              <div className="col gap-8">
                {event.setlist.map((song, i) => (
                  <div className="song-row" key={song.id} style={{ marginBottom: 0 }}>
                    <span className="chip sm" style={{ width: 24, justifyContent: 'center' }}>
                      {i + 1}
                    </span>
                    <span className="key-badge" style={{ background: 'var(--lilac)', color: 'var(--lilac-ink)' }}>
                      {song.key}
                    </span>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="strong truncate" style={{ fontSize: 13.5 }}>
                        {song.title}
                      </div>
                      <div className="tiny" style={{ fontWeight: 500 }}>
                        {song.artist} · {song.bpm} bpm {song.duration ? `· ${song.duration}` : ''}
                      </div>
                    </div>
                    <div className="row gap-4">
                      <button className="btn btn-outline btn-xs" onClick={() => setLyricsSong(song)}>
                        <BookOpen size={12} /> Cifra
                      </button>
                      {song.spotify && (
                        <a href={song.spotify} target="_blank" rel="noreferrer" className="icon-btn" style={{ width: 28, height: 28 }} title="Spotify">
                          <ExternalLink size={13} />
                        </a>
                      )}
                      {isManager && (
                        <button
                          className="icon-btn"
                          style={{ width: 28, height: 28 }}
                          title="Remover"
                          onClick={() => setSetlist(event.id, event.setlist.filter((s) => s.id !== song.id).map((s) => s.id))}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <div className="col gap-16">
            <Card pad style={{ background: 'linear-gradient(160deg, var(--lilac), #fff 70%)' }}>
              <div className="row between">
                <div>
                  <div className="eyebrow">Modo estante</div>
                  <h3 className="h3 mt-4">Pronto para o palco</h3>
                </div>
                <Music4 size={20} style={{ color: 'var(--lilac-ink)' }} />
              </div>
              <p className="sub mt-8" style={{ fontSize: 12.5 }}>
                Cifra em fonte grande, rolagem automática e tom destacado. Funciona no celular e no tablet.
              </p>
              <Btn
                variant="primary"
                block
                className="mt-16"
                icon={<BookOpen size={15} />}
                disabled={!event.setlist.length}
                onClick={() => setLyricsSong(event.setlist[0])}
              >
                Abrir modo estante
              </Btn>
            </Card>
            <Card pad>
              <SectionTitle title="Integrações" />
              <div className="col gap-10">
                {[
                  ['Spotify', '#1DB954', 'Referência oficial das faixas'],
                  ['Deezer', '#A238FF', 'Player alternativo'],
                  ['Cifra Club', '#C9752F', 'Cifra e letra sincronizadas'],
                  ['Holyrics', '#2665C9', 'Projeção automática'],
                ].map(([n, c, d]) => (
                  <div className="row gap-10" key={n}>
                    <span style={{ width: 10, height: 10, borderRadius: 4, background: c, flex: 'none' }} />
                    <div className="grow">
                      <div className="strong" style={{ fontSize: 12.5 }}>
                        {n}
                      </div>
                      <div className="tiny" style={{ fontWeight: 500 }}>
                        {d}
                      </div>
                    </div>
                    <Chip size="sm" tone="mint">
                      ativo
                    </Chip>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'checkin' && (
        <div className="grid side mt-20">
          <div className="col gap-16">
            <Card pad>
              <SectionTitle
                title="Controle de presença"
                sub={isPast ? 'Histórico do evento' : 'Quem já chegou ao prédio'}
                action={
                  <Chip tone={checked ? 'mint' : undefined} size="sm">
                    {checked}/{total} presentes
                  </Chip>
                }
              />
              <div className="col gap-8">
                {event.slots.map((slot) => {
                  const vol = look.vol(slot.volunteerId);
                  if (!vol) return null;
                  return (
                    <div className="row gap-10" key={slot.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
                      <Avatar name={vol.name} color={vol.avatarColor} size={32} status={slot.status === 'checked_in'} />
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="strong" style={{ fontSize: 12.5 }}>
                          {vol.name}
                        </div>
                        <div className="tiny" style={{ fontWeight: 500 }}>
                          {look.role(slot.roleId)?.name} · {look.dep(slot.departmentId)?.name}
                        </div>
                      </div>
                      {slot.status === 'checked_in' ? (
                        <div className="row gap-6">
                          <span className="tiny strong" style={{ color: 'var(--success)' }}>
                            {slot.checkedInAt ? new Date(slot.checkedInAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'presente'}
                          </span>
                          <CheckCircle2 size={16} style={{ color: 'var(--success)' }} />
                        </div>
                      ) : isManager ? (
                        <div className="row gap-4">
                          <Btn size="xs" variant="outline" onClick={() => setSlotStatus(event.id, slot.id, 'absent')}>
                            Ausente
                          </Btn>
                          <Btn size="xs" variant="primary" onClick={() => setSlotStatus(event.id, slot.id, 'checked_in')}>
                            Check-in
                          </Btn>
                        </div>
                      ) : (
                        <StatusBadge status={slot.status} />
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <div className="col gap-16">
            <Card pad style={{ textAlign: 'center' }}>
              <div className="eyebrow mb-8">QR Code do evento</div>
              <div
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  borderRadius: 20,
                  padding: 14,
                  display: 'inline-block',
                  boxShadow: 'var(--sh-sm)',
                }}
              >
                {qr ? <img src={qr} alt="QR Code de check-in" width={180} height={180} /> : <div style={{ width: 180, height: 180 }} />}
              </div>
              <div className="strong mt-12" style={{ fontSize: 13 }}>
                Aponte a câmera para registrar presença
              </div>
              <p className="sub mt-4" style={{ fontSize: 12 }}>
                Fixe no mural da recepção ou projete no telão antes do culto.
              </p>
              <div className="row gap-8 center mt-12">
                <Chip size="sm" tone="lilac">válido 40 min antes</Chip>
                <Chip size="sm" tone="mint">geolocalização ativa</Chip>
              </div>
            </Card>

            <Card pad>
              <SectionTitle title="Resumo do check-in" />
              <div className="row between" style={{ fontSize: 12.5, padding: '5px 0' }}>
                <span className="muted">Presentes</span>
                <span className="strong" style={{ color: 'var(--success)' }}>{checked}</span>
              </div>
              <div className="row between" style={{ fontSize: 12.5, padding: '5px 0' }}>
                <span className="muted">Confirmados sem check-in</span>
                <span className="strong">{confirmed}</span>
              </div>
              <div className="row between" style={{ fontSize: 12.5, padding: '5px 0' }}>
                <span className="muted">Ausentes</span>
                <span className="strong" style={{ color: 'var(--danger)' }}>
                  {event.slots.filter((s) => s.status === 'absent').length}
                </span>
              </div>
              <div className="row between" style={{ fontSize: 12.5, padding: '5px 0' }}>
                <span className="muted">Vagas abertas</span>
                <span className="strong">{total - filled}</span>
              </div>
              <div className="mt-12">
                <ProgressBar value={percent(checked, total)} tone="mint" />
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Drawer escolher voluntário */}
      <Drawer
        open={!!target}
        onClose={() => setTarget(null)}
        title={target ? look.role(target.roleId)?.name : ''}
        subtitle={`${formatDateLong(event.date)} · ${formatRange(event.startTime, event.endTime)}`}
        footer={<Btn variant="ghost" onClick={() => setTarget(null)}>Fechar</Btn>}
      >
        {target && (
          <div className="col gap-8">
            <div className="card pad-sm mb-8" style={{ background: 'var(--surface-2)' }}>
              <div className="tiny strong">{candidates.filter((c) => c.recommended).length} voluntários aptos e disponíveis</div>
              <div className="tiny mt-4" style={{ fontWeight: 500 }}>
                Ordenados por aptidão, disponibilidade e equilíbrio de carga.
              </div>
            </div>
            {candidates.slice(0, 14).map((c) => (
              <div
                key={c.volunteer.id}
                className="row gap-10"
                style={{
                  padding: 10,
                  borderRadius: 14,
                  border: '1px solid var(--line)',
                  background: c.recommended ? 'var(--surface)' : 'var(--surface-2)',
                  opacity: c.recommended ? 1 : 0.65,
                }}
              >
                <Avatar name={c.volunteer.name} color={c.volunteer.avatarColor} size={34} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="strong truncate" style={{ fontSize: 12.5 }}>
                    {c.volunteer.name}
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    {c.reasons[0]} · {c.load}x no mês
                  </div>
                </div>
                <Btn
                  size="xs"
                  variant={c.recommended ? 'primary' : 'outline'}
                  onClick={() => {
                    assign(event.id, target.id, c.volunteer.id);
                    setTarget(null);
                  }}
                >
                  Escalar
                </Btn>
              </div>
            ))}
          </div>
        )}
      </Drawer>

      {/* Modal repertório picker */}
      <Modal open={songPicker} onClose={() => setSongPicker(false)} title="Adicionar música" subtitle="Banco de músicas da igreja" footer={<Btn variant="ghost" onClick={() => setSongPicker(false)}>Fechar</Btn>}>
        <div className="col gap-8">
          {db.songs.map((s) => {
            const inList = event.setlist.some((x) => x.id === s.id);
            return (
              <div className="row gap-10" key={s.id} style={{ padding: 10, border: '1px solid var(--line)', borderRadius: 14 }}>
                <span className="key-badge">{s.key}</span>
                <div className="grow">
                  <div className="strong" style={{ fontSize: 13 }}>
                    {s.title}
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    {s.artist} · {s.bpm} bpm
                  </div>
                </div>
                <Btn
                  size="xs"
                  variant={inList ? 'outline' : 'primary'}
                  onClick={() => {
                    if (inList) return;
                    setSetlist(event.id, [...event.setlist.map((x) => x.id), s.id]);
                  }}
                >
                  {inList ? 'Adicionada' : 'Adicionar'}
                </Btn>
              </div>
            );
          })}
        </div>
      </Modal>

      {/* Modo estante */}
      <Modal open={!!lyricsSong} onClose={() => setLyricsSong(null)} title={lyricsSong?.title} subtitle={`${lyricsSong?.artist} · tom ${lyricsSong?.key} · ${lyricsSong?.bpm} bpm`} wide>
        <div className="row gap-8 mb-16 wrap">
          <Chip tone="lilac">Tom: {lyricsSong?.key}</Chip>
          <Chip>Capotraste: 0</Chip>
          <Chip tone="mint">Rolagem automática</Chip>
          {lyricsSong?.cifra && (
            <a href={lyricsSong.cifra} target="_blank" rel="noreferrer" className="chip">
              Cifra Club <ExternalLink size={12} />
            </a>
          )}
        </div>
        <pre
          style={{
            whiteSpace: 'pre-wrap',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 14,
            lineHeight: 1.9,
            color: 'var(--ink-2)',
            background: 'var(--surface-2)',
            padding: 20,
            borderRadius: 16,
          }}
        >
          {lyricsSong?.lyrics || 'Cifra não disponível para esta música.'}
        </pre>
      </Modal>

      {/* Modal novo item de roteiro */}
      <Modal
        open={runOpen}
        onClose={() => setRunOpen(false)}
        title="Adicionar ao roteiro"
        footer={
          <>
            <Btn variant="ghost" onClick={() => setRunOpen(false)}>Cancelar</Btn>
            <Btn variant="primary" onClick={addRunItem} disabled={!runDraft.title}>Adicionar</Btn>
          </>
        }
      >
        <div className="grid c2" style={{ gap: 12 }}>
          <Field label="Horário">
            <input className="input" type="time" value={runDraft.time} onChange={(e) => setRunDraft({ ...runDraft, time: e.target.value })} />
          </Field>
          <Field label="Duração (min)">
            <input className="input" type="number" value={runDraft.minutes} onChange={(e) => setRunDraft({ ...runDraft, minutes: Number(e.target.value) })} />
          </Field>
          <div style={{ gridColumn: '1 / -1' }}>
            <Field label="Momento">
              <input className="input" value={runDraft.title} onChange={(e) => setRunDraft({ ...runDraft, title: e.target.value })} placeholder="Louvor — bloco 1" />
            </Field>
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <Field label="Responsável">
              <input className="input" value={runDraft.owner} onChange={(e) => setRunDraft({ ...runDraft, owner: e.target.value })} placeholder="Ministro de Louvor" />
            </Field>
          </div>
        </div>
      </Modal>

      {/* Modal editar evento */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Editar evento"
        footer={
          <>
            <Btn variant="ghost" onClick={() => setEditOpen(false)}>Cancelar</Btn>
            <Btn
              variant="primary"
              onClick={() => {
                updateEvent(event.id, editDraft);
                setEditOpen(false);
                notify('Evento atualizado', 'success');
              }}
            >
              Salvar
            </Btn>
          </>
        }
      >
        <div className="col gap-14" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Título">
            <input className="input" value={editDraft.title} onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })} />
          </Field>
          <div className="grid c2" style={{ gap: 12 }}>
            <Field label="Data">
              <input className="input" type="date" value={editDraft.date} onChange={(e) => setEditDraft({ ...editDraft, date: e.target.value })} />
            </Field>
            <Field label="Local">
              <input className="input" value={editDraft.location} onChange={(e) => setEditDraft({ ...editDraft, location: e.target.value })} />
            </Field>
            <Field label="Início">
              <input className="input" type="time" value={editDraft.startTime} onChange={(e) => setEditDraft({ ...editDraft, startTime: e.target.value })} />
            </Field>
            <Field label="Término">
              <input className="input" type="time" value={editDraft.endTime} onChange={(e) => setEditDraft({ ...editDraft, endTime: e.target.value })} />
            </Field>
          </div>
          <Field label="Observações">
            <textarea className="textarea" value={editDraft.notes} onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })} />
          </Field>
          <Btn
            variant="danger"
            size="sm"
            onClick={() => {
              deleteEvent(event.id);
              nav('/app/eventos');
            }}
          >
            <Trash2 size={14} /> Excluir evento
          </Btn>
        </div>
      </Modal>

      {/* Modal pedir troca */}
      <Modal
        open={!!swapSlot}
        onClose={() => setSwapSlot(null)}
        title="Pedir troca"
        subtitle="Avisamos só quem tem a mesma função aprovada e está livre nesse horário."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setSwapSlot(null)}>Cancelar</Btn>
            <Btn
              variant="primary"
              icon={<Repeat2 size={15} />}
              disabled={!swapReason}
              onClick={() => {
                if (swapSlot) requestSwap(event.id, swapSlot.id, swapReason);
                setSwapSlot(null);
              }}
            >
              Enviar pedido
            </Btn>
          </>
        }
      >
        <Field label="Motivo">
          <textarea
            className="textarea"
            value={swapReason}
            onChange={(e) => setSwapReason(e.target.value)}
            placeholder="Ex.: imprevisto no trabalho, estou viajando..."
          />
        </Field>
      </Modal>
      <WhatsAppSheet
        open={waOpen}
        onClose={() => setWaOpen(false)}
        title="Avisar a equipe no WhatsApp"
        subtitle={`${event.title} · ${event.date.split('-').reverse().join('/')} às ${event.startTime}`}
        recipients={Array.from(new Set(event.slots.filter((s) => s.volunteerId).map((s) => s.volunteerId!))).map(
          (vid) => {
            const person =
              db.volunteers.find((v) => v.id === vid) ||
              ({ id: vid, name: 'Voluntário', email: '', phone: '' } as (typeof db.volunteers)[number]);
            const slot = event.slots.find((s) => s.volunteerId === vid);
            const roleName = slot ? look.role(slot.roleId)?.name || 'equipe' : 'equipe';
            return {
              id: vid,
              name: person.name,
              phone: person.phone,
              detail: roleName,
              message: messageSchedule(person, event, roleName, db.settings),
            };
          },
        )}
        message={messageSchedule(
          { name: 'equipe', id: '', email: '', phone: '' } as any,
          event,
          'sua função',
          db.settings,
        )}
        actionLabel="Avisar"
        emptyLabel="Nenhum voluntário escalado ainda — monte a escala primeiro."
      />
    </>
  );
};
