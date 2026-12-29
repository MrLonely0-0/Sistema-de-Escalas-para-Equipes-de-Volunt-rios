import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, HeartHandshake, HeartPulse, MessageCircle, Sparkles, TrendingDown, Users } from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { Avatar, Btn, Card, Chip, EmptyState, PageHead, ProgressBar, SectionTitle, StatCard, StatusBadge } from '../components/ui';
import { Donut, MoodDots, TrendChart } from '../components/ui/charts';
import { formatDate, formatDateLong, relativeTime, todayISO } from '../lib/utils';

const MOOD_FACES = [
  { score: 1 as const, face: '😖', label: 'Muito cansado' },
  { score: 2 as const, face: '😕', label: 'Um pouco pra baixo' },
  { score: 3 as const, face: '😐', label: 'Neutro' },
  { score: 4 as const, face: '🙂', label: 'Bem' },
  { score: 5 as const, face: '😄', label: 'Muito bem' },
];

export const Care: React.FC = () => {
  const { db, me, role, addMood, notify } = useApp();
  const look = useLookups();
  const nav = useNavigate();
  const isManager = role === 'admin' || role === 'leader';
  const [score, setScore] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);

  const active = db.volunteers.filter((v) => v.status === 'active' && v.moodHistory.length);
  const latest = active.map((v) => ({ v, last: v.moodHistory[v.moodHistory.length - 1] }));
  const alerts = latest.filter((x) => x.last.score <= 2 || (x.v.moodHistory.length >= 2 && x.v.moodHistory.slice(-2).every((m) => m.score <= 2)));
  const distribution = [1, 2, 3, 4, 5].map((s) => active.filter((v) => v.moodHistory[v.moodHistory.length - 1]?.score === s).length);
  const avg = active.length ? active.reduce((a, v) => a + (v.moodHistory[v.moodHistory.length - 1]?.score || 0), 0) / active.length : 0;

  const myMood = me?.moodHistory || [];

  const submitMood = () => {
    if (!me) return;
    addMood(me.id, score, note);
    setSent(true);
    setNote('');
  };

  return (
    <>
      <PageHead
        eyebrow="Cuidado pastoral"
        title="Como está o coração de quem serve?"
        subtitle="O felicitômetro ajuda a liderança a perceber cansaço, desânimo e sobrecarga antes que a pessoa desista."
      />

      <div className="grid side">
        <div className="col gap-16">
          {/* Check-in */}
          <Card pad style={{ background: 'var(--grad-mesh), var(--surface)' }}>
            <SectionTitle
              title={sent ? 'Obrigado por compartilhar!' : 'Como você está hoje?'}
              sub="Sua resposta fica visível para a liderança do seu ministério."
              action={<Chip tone="lilac" size="sm"><HeartPulse size={12} /> 10 segundos</Chip>}
            />
            {sent ? (
              <div className="row gap-10" style={{ background: 'var(--mint)', borderRadius: 16, padding: 16 }}>
                <CheckCircle2 size={22} style={{ color: 'var(--mint-ink)' }} />
                <div>
                  <div className="strong" style={{ color: 'var(--mint-ink)', fontSize: 13 }}>
                    Registro salvo
                  </div>
                  <div className="tiny" style={{ color: 'var(--mint-ink)', fontWeight: 500 }}>
                    Seu líder foi avisado com carinho. Obrigado por ser transparente.
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="row gap-8" style={{ justifyContent: 'space-between' }}>
                  {MOOD_FACES.map((m) => (
                    <button
                      key={m.score}
                      onClick={() => setScore(m.score)}
                      style={{
                        flex: 1,
                        border: `1.5px solid ${score === m.score ? 'var(--primary)' : 'var(--line)'}`,
                        background: score === m.score ? 'var(--primary-050)' : 'var(--surface)',
                        borderRadius: 16,
                        padding: '12px 6px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 5,
                        transition: 'all .18s',
                      }}
                    >
                      <span style={{ fontSize: 24 }}>{m.face}</span>
                      <span className="tiny" style={{ fontWeight: 600, fontSize: 9.5, textAlign: 'center', lineHeight: 1.2 }}>
                        {m.label}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="mt-16">
                  <textarea
                    className="textarea"
                    placeholder="Quer contar o que está acontecendo? (opcional)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    style={{ minHeight: 70 }}
                  />
                </div>
                <div className="row between mt-12 wrap gap-8">
                  <span className="tiny" style={{ fontWeight: 500 }}>
                    {myMood.length ? `Último registro: ${formatDate(myMood[myMood.length - 1].date)}` : 'Primeiro registro'}
                  </span>
                  <Btn variant="primary" onClick={submitMood} icon={<Sparkles size={15} />}>
                    Enviar
                  </Btn>
                </div>
              </>
            )}
          </Card>

          {isManager && (
            <>
              <div className="grid c3">
                <StatCard label="Média de energia" value={avg.toFixed(1)} icon={<HeartPulse size={18} />} tone="mint" hint="escala de 1 a 5" />
                <StatCard label="Alertas ativos" value={alerts.length} icon={<AlertTriangle size={18} />} tone="rose" hint="precisam de contato" />
                <StatCard label="Respostas recentes" value={active.length} icon={<Users size={18} />} tone="sky" hint="nos últimos 90 dias" />
              </div>

              <Card pad>
                <SectionTitle title="Alertas de cuidado" sub="Voluntários com energia baixa — priorize uma conversa" action={<Chip tone={alerts.length ? 'rose' : 'mint'} size="sm">{alerts.length} alertas</Chip>} />
                {alerts.length === 0 ? (
                  <EmptyState icon={<CheckCircle2 size={22} />} title="Nenhum alerta ativo" description="Sua equipe está bem. Continue cultivando esse cuidado." />
                ) : (
                  <div className="col gap-10">
                    {alerts.map(({ v, last }) => (
                      <div className="row gap-10" key={v.id} style={{ background: 'var(--rose)', borderRadius: 14, padding: 12 }}>
                        <Avatar name={v.name} color={v.avatarColor} size={36} />
                        <div className="grow" style={{ minWidth: 0 }}>
                          <div className="row gap-6">
                            <span className="strong" style={{ fontSize: 13 }}>
                              {v.name}
                            </span>
                            <StatusBadge status="absent" label={`${last.score}/5`} />
                          </div>
                          <div className="tiny" style={{ fontWeight: 500, color: 'var(--rose-ink)' }}>
                            {last.note || 'Sem comentário'} · {relativeTime(last.date)}
                          </div>
                        </div>
                        <div className="row gap-4">
                          <Btn size="xs" variant="outline" onClick={() => nav(`/app/voluntarios/${v.id}`)}>
                            Ver perfil
                          </Btn>
                          <Btn size="xs" variant="primary" icon={<MessageCircle size={12} />} onClick={() => notify(`Mensagem carinhosa enviada para ${v.name.split(' ')[0]}`, 'success')}>
                            Contatar
                          </Btn>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card pad>
                <SectionTitle title="Distribuição de humor" sub="Como a equipe se sente no serviço" />
                <div className="row gap-24 wrap" style={{ alignItems: 'center' }}>
                  <Donut
                    size={150}
                    thickness={15}
                    segments={[
                      { value: distribution[0], color: '#D94550' },
                      { value: distribution[1], color: '#F4814B' },
                      { value: distribution[2], color: '#D9A02B' },
                      { value: distribution[3], color: '#4B3ED8' },
                      { value: distribution[4], color: '#16976B' },
                    ]}
                    center={
                      <div>
                        <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'var(--font-display)' }}>{avg.toFixed(1)}</div>
                        <div className="tiny" style={{ fontWeight: 500 }}>
                          média geral
                        </div>
                      </div>
                    }
                  />
                  <div className="col gap-8 grow" style={{ minWidth: 180 }}>
                    {MOOD_FACES.map((m, i) => (
                      <div className="row gap-8" key={m.score}>
                        <span style={{ fontSize: 14 }}>{m.face}</span>
                        <div className="grow">
                          <ProgressBar
                            value={active.length ? (distribution[i] / active.length) * 100 : 0}
                            height={6}
                            tone={i <= 1 ? 'rose' : i === 2 ? 'accent' : 'mint'}
                          />
                        </div>
                        <span className="tiny strong" style={{ minWidth: 18, textAlign: 'right' }}>
                          {distribution[i]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            </>
          )}
        </div>

        <div className="col gap-16">
          <Card pad>
            <SectionTitle title="Meu histórico" sub="Como você se sentiu nas últimas semanas" />
            {myMood.length ? (
              <>
                <TrendChart data={myMood.slice(-6).map((m) => m.score)} height={110} color="#4B3ED8" showGrid />
                <div className="col gap-8 mt-16">
                  {[...myMood].reverse().slice(0, 4).map((m) => (
                    <div className="row between" key={m.id} style={{ fontSize: 12 }}>
                      <span className="muted">{formatDateLong(m.date)}</span>
                      <MoodDots score={m.score} />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <EmptyState icon={<HeartPulse size={22} />} title="Nenhum registro ainda" description="Responda acima para começar seu histórico." />
            )}
          </Card>

          {isManager ? (
            <Card pad>
              <SectionTitle title="Últimas respostas da equipe" />
              <div className="col gap-10">
                {latest
                  .sort((a, b) => (a.last.date < b.last.date ? 1 : -1))
                  .slice(0, 7)
                  .map(({ v, last }) => (
                    <div className="row gap-8" key={v.id}>
                      <Avatar name={v.name} color={v.avatarColor} size={26} />
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="strong truncate" style={{ fontSize: 12 }}>
                          {v.name}
                        </div>
                        <div className="tiny" style={{ fontWeight: 500 }}>
                          {formatDate(last.date)} · {look.dep(v.departmentIds[0])?.name}
                        </div>
                      </div>
                      <MoodDots score={last.score} size={7} />
                    </div>
                  ))}
              </div>
            </Card>
          ) : (
            <Card pad>
              <SectionTitle title="Por que isso importa?" />
              <p className="sub" style={{ fontSize: 12.5, lineHeight: 1.6 }}>
                Servir é dádiva, não obrigação. Quando você compartilha como está, a liderança consegue ajustar a escala,
                oferecer descanso e cuidar de você de verdade.
              </p>
              <div className="row gap-6 mt-12 wrap">
                <Chip size="sm" tone="mint">sigiloso para a equipe</Chip>
                <Chip size="sm" tone="lilac">visível ao líder</Chip>
              </div>
            </Card>
          )}

          <Card pad style={{ background: 'linear-gradient(160deg, var(--rose), #fff 80%)' }}>
            <div className="row gap-8 strong" style={{ fontSize: 12.5, color: 'var(--rose-ink)' }}>
              <HeartHandshake size={16} /> Sinais de que precisamos conversar
            </div>
            <ul className="col gap-8 mt-12">
              {['Faltas ou atrasos recorrentes', 'Queda no engajamento', 'Pedidos de troca em sequência', 'Humor baixo por 2+ semanas'].map((t) => (
                <li key={t} className="row gap-6" style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                  <span style={{ width: 5, height: 5, borderRadius: 9, background: 'var(--rose-ink)', flex: 'none' }} />
                  {t}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
};
