import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  ExternalLink,
  Headphones,
  Music4,
  Plus,
  Search,
  Trash2,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../lib/store';
import { Btn, Card, Chip, EmptyState, Modal, PageHead, SectionTitle, Tabs } from '../components/ui';
import { formatDateLong, formatRange, todayISO } from '../lib/utils';
import { Song } from '../lib/types';

export const Worship: React.FC = () => {
  const { db, role, setSetlist, notify } = useApp();
  const isManager = role === 'admin' || role === 'leader';
  const [tab, setTab] = useState<'events' | 'library'>('events');
  const future = useMemo(
    () => db.events.filter((e) => e.date >= todayISO()).sort((a, b) => a.date.localeCompare(b.date)),
    [db.events],
  );
  const [eventId, setEventId] = useState(future[0]?.id || '');
  const event = db.events.find((e) => e.id === eventId) || future[0];
  const [pickerOpen, setPickerOpen] = useState(false);
  const [standBy, setStandBy] = useState<Song | null>(null);
  const [query, setQuery] = useState('');

  const library = db.songs.filter(
    (s) => s.title.toLowerCase().includes(query.toLowerCase()) || s.artist.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <>
      <PageHead
        eyebrow="Louvor"
        title="Repertório & cifras"
        subtitle="Monte a lista de cada culto, defina o tom oficial e deixe a equipe ouvir a referência exata."
      >
        <Btn variant="outline" icon={<Headphones size={15} />} onClick={() => notify('Referências sincronizadas com Spotify e Deezer', 'success')}>
          Sincronizar streaming
        </Btn>
      </PageHead>

      <Tabs
        tabs={[
          { id: 'events', label: 'Repertório dos cultos', icon: <CalendarDays size={15} />, count: future.length },
          { id: 'library', label: 'Banco de músicas', icon: <Music4 size={15} />, count: db.songs.length },
        ]}
        active={tab}
        onChange={(t) => setTab(t as typeof tab)}
      />

      {tab === 'events' ? (
        <div className="grid side-l mt-20">
          <Card pad-sm>
            <SectionTitle title="Próximos cultos" />
            <div className="col gap-6">
              {future.slice(0, 9).map((e) => {
                const on = e.id === event?.id;
                return (
                  <button
                    key={e.id}
                    onClick={() => setEventId(e.id)}
                    className="row between"
                    style={{
                      border: `1px solid ${on ? 'var(--primary)' : 'var(--line)'}`,
                      background: on ? 'var(--primary-050)' : 'var(--surface)',
                      borderRadius: 12,
                      padding: '9px 11px',
                      textAlign: 'left',
                    }}
                  >
                    <div>
                      <div className="strong" style={{ fontSize: 12.5 }}>
                        {e.title.replace('Culto de ', '')}
                      </div>
                      <div className="tiny" style={{ fontWeight: 500 }}>
                        {formatDateLong(e.date)} · {formatRange(e.startTime, e.endTime)}
                      </div>
                    </div>
                    <Chip size="sm" tone={e.setlist.length ? 'lilac' : undefined}>
                      {e.setlist.length}
                    </Chip>
                  </button>
                );
              })}
            </div>
          </Card>

          {event ? (
            <div className="col gap-16">
              <Card pad>
                <SectionTitle
                  title={event.title}
                  sub={`${formatDateLong(event.date)} · ${event.setlist.length} músicas · ${event.setlist.reduce((a, s) => a + Number(s.duration?.split(':')[0] || 0), 0)} min de música`}
                  action={isManager ? <Btn size="sm" variant="soft" icon={<Plus size={14} />} onClick={() => setPickerOpen(true)}>Adicionar</Btn> : undefined}
                />
                {event.setlist.length === 0 ? (
                  <EmptyState icon={<Music4 size={22} />} title="Nenhuma música ainda" description="Monte o repertório para a equipe estudar antes do culto." />
                ) : (
                  <div className="col gap-8">
                    {event.setlist.map((song, i) => (
                      <div className="song-row" key={song.id} style={{ marginBottom: 0 }}>
                        <span className="chip sm" style={{ width: 24, justifyContent: 'center' }}>
                          {i + 1}
                        </span>
                        <span className="key-badge">{song.key}</span>
                        <div className="grow" style={{ minWidth: 0 }}>
                          <div className="strong truncate" style={{ fontSize: 13.5 }}>
                            {song.title}
                          </div>
                          <div className="tiny" style={{ fontWeight: 500 }}>
                            {song.artist} · {song.bpm} bpm · {song.duration || '—'}
                          </div>
                        </div>
                        <div className="row gap-4">
                          <button className="btn btn-outline btn-xs" onClick={() => setStandBy(song)}>
                            <BookOpen size={12} /> Cifra
                          </button>
                          {song.spotify && (
                            <a href={song.spotify} target="_blank" rel="noreferrer" className="btn btn-outline btn-xs" title="Spotify">
                              <ExternalLink size={12} />
                            </a>
                          )}
                          {isManager && (
                            <button
                              className="icon-btn"
                              style={{ width: 28, height: 28 }}
                              onClick={() => setSetlist(event.id, event.setlist.filter((s) => s.id !== song.id).map((s) => s.id))}
                              aria-label="Remover"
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

              <div className="grid c2" style={{ gap: 16 }}>
                <Card pad style={{ background: 'linear-gradient(160deg, var(--primary-050), #fff 80%)' }}>
                  <div className="row between">
                    <div>
                      <div className="eyebrow">Modo estante</div>
                      <h3 className="h3 mt-4">Cifra pronta para o palco</h3>
                    </div>
                    <BookOpen size={20} style={{ color: 'var(--primary)' }} />
                  </div>
                  <p className="sub mt-8" style={{ fontSize: 12.5 }}>
                    Fonte grande, tom destacado e rolagem automática. Abre no celular do músico e no tablet do palco.
                  </p>
                  <Btn variant="primary" block className="mt-12" disabled={!event.setlist.length} onClick={() => setStandBy(event.setlist[0])}>
                    Abrir repertório
                  </Btn>
                </Card>
                <Card pad>
                  <SectionTitle title="Tons do culto" />
                  <div className="row wrap gap-6">
                    {event.setlist.map((s) => (
                      <span key={s.id} className="key-badge" title={s.title}>
                        {s.key}
                      </span>
                    ))}
                    {!event.setlist.length && <span className="tiny">—</span>}
                  </div>
                  <div className="tiny mt-12" style={{ fontWeight: 500 }}>
                    Sequência pensada para transições suaves entre músicas.
                  </div>
                </Card>
              </div>
            </div>
          ) : (
            <Card>
              <EmptyState icon={<CalendarDays size={24} />} title="Nenhum culto futuro" />
            </Card>
          )}
        </div>
      ) : (
        <div className="mt-20">
          <Card pad-sm style={{ marginBottom: 16 }}>
            <div className="input-icon" style={{ maxWidth: 340 }}>
              <Search size={16} />
              <input className="input" placeholder="Buscar música ou artista..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </Card>
          <div className="grid c2">
            {library.map((s) => (
              <Card key={s.id} pad className="card-hover">
                <div className="row between" style={{ alignItems: 'flex-start' }}>
                  <div className="row gap-10">
                    <span className="key-badge" style={{ width: 42, height: 42, borderRadius: 12, fontSize: 13 }}>
                      {s.key}
                    </span>
                    <div>
                      <div className="strong" style={{ fontSize: 13.5 }}>
                        {s.title}
                      </div>
                      <div className="tiny" style={{ fontWeight: 500 }}>
                        {s.artist} · {s.bpm} bpm · {s.duration}
                      </div>
                    </div>
                  </div>
                  <button className="btn btn-outline btn-xs" onClick={() => setStandBy(s)}>
                    <BookOpen size={12} /> Cifra
                  </button>
                </div>
                <div className="row gap-6 mt-12 wrap">
                  {s.spotify && (
                    <a href={s.spotify} target="_blank" rel="noreferrer" className="chip sm" style={{ background: '#1DB95426', color: '#1DB954' }}>
                      Spotify
                    </a>
                  )}
                  {s.deezer && (
                    <a href={s.deezer} target="_blank" rel="noreferrer" className="chip sm" style={{ background: '#A238FF26', color: '#A238FF' }}>
                      Deezer
                    </a>
                  )}
                  {s.cifra && (
                    <a href={s.cifra} target="_blank" rel="noreferrer" className="chip sm" style={{ background: 'var(--peach)', color: 'var(--peach-ink)' }}>
                      Cifra Club
                    </a>
                  )}
                  <button
                    className="chip sm"
                    style={{ background: 'var(--surface-2)', cursor: 'pointer', marginLeft: 'auto' }}
                    onClick={() => event && setSetlist(event.id, [...event.setlist.map((x) => x.id), s.id])}
                  >
                    <Plus size={11} /> adicionar ao culto
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Adicionar música ao repertório" subtitle={event?.title} footer={<Btn variant="ghost" onClick={() => setPickerOpen(false)}>Fechar</Btn>}>
        <div className="col gap-8">
          {db.songs.map((s) => {
            const inList = event?.setlist.some((x) => x.id === s.id);
            return (
              <div key={s.id} className="row gap-10" style={{ border: '1px solid var(--line)', borderRadius: 14, padding: 10 }}>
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
                    if (!event || inList) return;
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

      <Modal open={!!standBy} onClose={() => setStandBy(null)} title={standBy?.title} subtitle={`${standBy?.artist} · tom ${standBy?.key} · ${standBy?.bpm} bpm`} wide>
        <div className="row gap-8 mb-16 wrap">
          <Chip tone="lilac">Tom: {standBy?.key}</Chip>
          <Chip>Capotraste: 0</Chip>
          <Chip tone="mint">Rolagem automática</Chip>
          {standBy?.cifra && (
            <a href={standBy.cifra} target="_blank" rel="noreferrer" className="chip">
              Cifra Club <ExternalLink size={12} />
            </a>
          )}
          {standBy?.spotify && (
            <a href={standBy.spotify} target="_blank" rel="noreferrer" className="chip">
              Spotify <ExternalLink size={12} />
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
          {standBy?.lyrics || 'Cifra não disponível para esta música.'}
        </pre>
      </Modal>
    </>
  );
};
