import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Clock3, Repeat2, ShieldCheck, Sparkles, UserCheck, X } from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { Avatar, Btn, Card, Chip, EmptyState, PageHead, ProgressBar, SectionTitle, StatusBadge, Tabs } from '../components/ui';
import { formatDateLong, formatRange, relativeTime } from '../lib/utils';

export const Swaps: React.FC = () => {
  const { db, me, role, resolveSwap, notify } = useApp();
  const look = useLookups();
  const nav = useNavigate();
  const isManager = role === 'admin' || role === 'leader';
  const [tab, setTab] = useState<'open' | 'mine' | 'history'>('open');

  const open = db.swaps.filter((s) => s.status === 'open' || s.status === 'accepted');
  const mine = db.swaps.filter((s) => s.requesterId === me?.id || s.acceptedBy === me?.id || s.candidates.includes(me?.id || ''));
  const history = db.swaps.filter((s) => ['approved', 'declined', 'expired'].includes(s.status));

  const list = tab === 'open' ? open : tab === 'mine' ? mine : history;

  const renderSwap = (swap: (typeof db.swaps)[number]) => {
    const evt = db.events.find((e) => e.id === swap.eventId);
    const requester = look.vol(swap.requesterId);
    if (!evt) return null;
    const roleInfo = look.role(swap.roleId);
    const accepted = swap.acceptedBy ? look.vol(swap.acceptedBy) : null;
    const isCandidate = swap.candidates.includes(me?.id || '');

    return (
      <Card key={swap.id} pad className="card-hover">
        <div className="row between wrap gap-12" style={{ alignItems: 'flex-start' }}>
          <div className="row gap-12" style={{ minWidth: 240 }}>
            <div
              style={{
                width: 50,
                height: 50,
                borderRadius: 15,
                background: 'var(--peach)',
                color: 'var(--peach-ink)',
                display: 'grid',
                placeItems: 'center',
                flex: 'none',
              }}
            >
              <Repeat2 size={20} />
            </div>
            <div>
              <div className="row gap-8 wrap">
                <span className="strong" style={{ fontSize: 14 }}>
                  {roleInfo?.name}
                </span>
                <StatusBadge status={swap.status} />
              </div>
              <div className="tiny mt-4" style={{ fontWeight: 500 }}>
                {evt.title} · {formatDateLong(evt.date)} · {formatRange(evt.startTime, evt.endTime)}
              </div>
              <div className="row gap-6 mt-8">
                <Avatar name={requester?.name || ''} color={requester?.avatarColor} size={22} />
                <span className="tiny" style={{ fontWeight: 600 }}>
                  {requester?.name} pediu troca · {relativeTime(swap.createdAt)}
                </span>
              </div>
            </div>
          </div>
          <div className="row gap-8 wrap">
            {swap.status === 'open' && isCandidate && (
              <Btn variant="accent" size="sm" icon={<Check size={14} />} onClick={() => resolveSwap(swap.id, 'accept', me?.id)}>
                Aceitar cobrir
              </Btn>
            )}
            {swap.status === 'accepted' && isManager && (
              <Btn variant="primary" size="sm" icon={<ShieldCheck size={14} />} onClick={() => resolveSwap(swap.id, 'approve')}>
                Aprovar troca
              </Btn>
            )}
            {swap.status === 'open' && isManager && (
              <Btn variant="outline" size="sm" onClick={() => resolveSwap(swap.id, 'decline')}>
                Encerrar
              </Btn>
            )}
            <button className="btn btn-ghost btn-sm" onClick={() => nav(`/app/eventos/${evt.id}`)}>
              Ver evento <ArrowRight size={14} />
            </button>
          </div>
        </div>

        <div className="card pad-sm mt-16" style={{ background: 'var(--surface-2)' }}>
          <div className="row gap-8" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
            <span className="strong">Motivo:</span> {swap.reason}
          </div>
        </div>

        <div className="grid c2 mt-16" style={{ gap: 14 }}>
          <div>
            <div className="tiny strong mb-8" style={{ color: 'var(--ink-2)' }}>
              Candidatos filtrados pelo algoritmo
            </div>
            <div className="col gap-6">
              {swap.candidates.slice(0, 3).map((id) => {
                const v = look.vol(id);
                return (
                  <div className="row gap-8" key={id}>
                    <Avatar name={v?.name || ''} color={v?.avatarColor} size={24} />
                    <span className="tiny grow truncate" style={{ fontWeight: 600 }}>
                      {v?.name}
                    </span>
                    <Chip size="sm" tone="mint">
                      apto e livre
                    </Chip>
                  </div>
                );
              })}
              {!swap.candidates.length && (
                <span className="tiny" style={{ fontWeight: 500 }}>
                  Nenhum candidato compatível encontrado.
                </span>
              )}
            </div>
          </div>
          <div>
            <div className="tiny strong mb-8" style={{ color: 'var(--ink-2)' }}>
              Situação
            </div>
            {accepted ? (
              <div className="row gap-8">
                <Avatar name={accepted.name} color={accepted.avatarColor} size={26} />
                <div className="grow">
                  <div className="tiny strong">{accepted.name} aceitou cobrir</div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    {swap.status === 'approved' ? 'Escala atualizada e líder avisado' : 'Aguardando aprovação do líder'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="row gap-6" style={{ fontSize: 12, color: 'var(--muted)' }}>
                <Clock3 size={14} /> Aguardando resposta dos candidatos
              </div>
            )}
            {swap.status === 'open' && <ProgressBar value={40} tone="accent" height={5} />}
          </div>
        </div>
      </Card>
    );
  };

  const openCount = open.length;

  return (
    <>
      <PageHead
        eyebrow="Trocas"
        title="Sistema inteligente de trocas"
        subtitle="Quando alguém não pode servir, o sistema encontra apenas quem tem a função aprovada e está livre no horário."
      >
        <Btn variant="outline" icon={<Sparkles size={15} />} onClick={() => { notify('Candidatos notificados no WhatsApp', 'success'); }}>
          Reenviar convites
        </Btn>
      </PageHead>

      <div className="grid c3" style={{ marginBottom: 20 }}>
        {[
          { n: open.filter((s) => s.status === 'open').length, l: 'Aguardando candidatos', c: 'var(--peach)', ink: 'var(--peach-ink)' },
          { n: open.filter((s) => s.status === 'accepted').length, l: 'Aguardando aprovação', c: 'var(--gold)', ink: 'var(--gold-ink)' },
          { n: history.filter((s) => s.status === 'approved').length, l: 'Trocas concluídas', c: 'var(--mint)', ink: 'var(--mint-ink)' },
        ].map((s) => (
          <Card key={s.l} pad-sm>
            <div className="row gap-12">
              <div style={{ width: 42, height: 42, borderRadius: 13, background: s.c, color: s.ink, display: 'grid', placeItems: 'center' }}>
                <Repeat2 size={18} />
              </div>
              <div>
                <div className="stat-value" style={{ fontSize: 22 }}>
                  {s.n}
                </div>
                <div className="tiny" style={{ fontWeight: 600 }}>
                  {s.l}
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Tabs
        tabs={[
          { id: 'open', label: 'Em andamento', count: openCount },
          { id: 'mine', label: 'Minhas trocas', count: mine.length },
          { id: 'history', label: 'Histórico', count: history.length },
        ]}
        active={tab}
        onChange={(t) => setTab(t as typeof tab)}
      />

      <div className="col gap-12 mt-20">
        {list.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Repeat2 size={24} />}
              title="Nenhuma troca por aqui"
              description="Quando alguém não puder servir, o pedido aparece nesta tela com os candidatos já filtrados."
            />
          </Card>
        ) : (
          list.map(renderSwap)
        )}
      </div>

      <Card pad className="mt-20" style={{ background: 'var(--grad-mesh), var(--surface)' }}>
        <SectionTitle title="Como o algoritmo escolhe os candidatos" />
        <div className="grid c4" style={{ gap: 16 }}>
          {[
            ['Mesma função aprovada', 'Só quem já foi aprovado pelo líder para aquela função.'],
            ['Livre no horário', 'Disponibilidade declarada + sem conflito com outra escala.'],
            ['Carga equilibrada', 'Quem está servindo muito aparece depois na lista.'],
            ['Aprovação do líder', 'A escala só muda após o líder validar a troca.'],
          ].map(([t, d], i) => (
            <div key={t}>
              <div className="chip sm primary mb-8" style={{ height: 20 }}>
                {i + 1}
              </div>
              <div className="strong" style={{ fontSize: 12.5 }}>
                {t}
              </div>
              <div className="tiny mt-4" style={{ fontWeight: 500, lineHeight: 1.5 }}>
                {d}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
};
