import React from 'react';
import { Award, Crown, Flame, Medal, Sparkles, Star, Target, TrendingUp, Trophy, Users } from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { Avatar, Card, Chip, PageHead, ProgressBar, SectionTitle, StatCard } from '../components/ui';
import { RankBars } from '../components/ui/charts';
import { loadOf } from '../lib/scheduler';
import { monthKey, monthLabel, todayISO } from '../lib/utils';

const MEDAL_LIBRARY = [
  { name: 'Pontualidade', icon: <Medal size={16} />, desc: '10 check-ins no horário', tone: 'mint' },
  { name: 'Cobertura de troca', icon: <Target size={16} />, desc: 'Cobriu 3 trocas de colegas', tone: 'peach' },
  { name: '3 meses seguidos', icon: <Flame size={16} />, desc: 'Serviu 3 meses sem faltar', tone: 'rose' },
  { name: 'Disponibilidade em dia', icon: <Sparkles size={16} />, desc: 'Respondeu no prazo 6 meses', tone: 'lilac' },
  { name: 'Mentor', icon: <Users size={16} />, desc: 'Treinou um novo voluntário', tone: 'sky' },
  { name: 'Coração de servo', icon: <Award size={16} />, desc: 'Reconhecimento da liderança', tone: 'gold' },
] as const;

export const Engagement: React.FC = () => {
  const { db, me } = useApp();
  const look = useLookups();
  const month = monthKey(todayISO());
  const load = loadOf(db, month);

  const ranking = [...db.volunteers]
    .filter((v) => v.status === 'active')
    .sort((a, b) => b.points - a.points);

  const myRank = ranking.findIndex((v) => v.id === me?.id) + 1;
  const podium = ranking.slice(0, 3);
  const myPoints = me?.points || 0;

  const depRanking = db.departments.map((d) => {
    const members = db.volunteers.filter((v) => v.departmentIds.includes(d.id) && v.status === 'active');
    const total = members.reduce((a, v) => a + v.points, 0);
    const perCapita = members.length ? Math.round(total / members.length) : 0;
    return { label: d.name, value: perCapita, color: d.color, note: `${members.length} pessoas` };
  });

  return (
    <>
      <PageHead
        eyebrow="Engajamento"
        title="Reconhecimento que motiva"
        subtitle="Pontos e medalhas para valorizar quem serve com constância — sem competição doentia."
      />

      <div className="grid c4">
        <StatCard label="Meus pontos" value={myPoints} icon={<Star size={18} />} tone="gold" hint="+15 por disponibilidade no prazo" />
        <StatCard label="Minha posição" value={`#${myRank}`} icon={<Trophy size={18} />} tone="lilac" hint={`de ${ranking.length} voluntários ativos`} />
        <StatCard label="Minhas medalhas" value={me?.medals.length || 0} icon={<Medal size={18} />} tone="mint" />
        <StatCard label="Trocas cobertas" value={me?.swapsCovered || 0} icon={<Target size={18} />} tone="peach" hint="+40 pontos cada" />
      </div>

      <div className="grid side mt-20">
        <div className="col gap-16">
          {/* Pódio */}
          <Card pad style={{ background: 'linear-gradient(160deg, var(--gold), #fff 75%)' }}>
            <SectionTitle title="Pódio do mês" sub={monthLabel(month)} action={<Chip tone="gold" size="sm"><Crown size={12} /> top 3</Chip>} />
            <div className="row gap-16" style={{ alignItems: 'flex-end', justifyContent: 'center', padding: '10px 0' }}>
              {[podium[1], podium[0], podium[2]].map((v, i) => {
                if (!v) return null;
                const realIndex = i === 1 ? 0 : i === 0 ? 1 : 2;
                const height = realIndex === 0 ? 96 : realIndex === 1 ? 74 : 62;
                return (
                  <div key={v.id} className="col" style={{ alignItems: 'center', flex: 1, maxWidth: 130 }}>
                    {realIndex === 0 && <Crown size={20} style={{ color: 'var(--gold-ink)', marginBottom: 6 }} />}
                    <Avatar name={v.name} color={v.avatarColor} size={realIndex === 0 ? 62 : 50} />
                    <div className="strong mt-8" style={{ fontSize: 12.5, textAlign: 'center' }}>
                      {v.name.split(' ').slice(0, 2).join(' ')}
                    </div>
                    <div className="tiny" style={{ fontWeight: 600 }}>
                      {v.points} pts
                    </div>
                    <div
                      style={{
                        width: '100%',
                        height,
                        marginTop: 8,
                        borderRadius: '14px 14px 0 0',
                        background: realIndex === 0 ? 'var(--accent)' : 'var(--primary-100)',
                        display: 'grid',
                        placeItems: 'center',
                        color: realIndex === 0 ? '#fff' : 'var(--primary-700)',
                        fontFamily: 'var(--font-display)',
                        fontWeight: 800,
                        fontSize: 22,
                      }}
                    >
                      {realIndex + 1}º
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Ranking */}
          <Card pad>
            <SectionTitle title="Ranking completo" sub="Atualizado em tempo real" action={<Chip size="sm"><TrendingUp size={12} /> {ranking.length} ativos</Chip>} />
            <div className="col gap-6">
              {ranking.slice(0, 12).map((v, i) => (
                <div
                  key={v.id}
                  className="row gap-10"
                  style={{
                    padding: '8px 10px',
                    borderRadius: 12,
                    background: v.id === me?.id ? 'var(--primary-050)' : i % 2 ? 'var(--surface-2)' : 'transparent',
                  }}
                >
                  <span
                    className="chip sm"
                    style={{
                      width: 26,
                      justifyContent: 'center',
                      background: i < 3 ? 'var(--gold)' : 'var(--surface-3)',
                      color: i < 3 ? 'var(--gold-ink)' : 'var(--muted)',
                    }}
                  >
                    {i + 1}
                  </span>
                  <Avatar name={v.name} color={v.avatarColor} size={30} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="row gap-6">
                      <span className="strong truncate" style={{ fontSize: 12.5 }}>
                        {v.name}
                      </span>
                      {v.medals.length > 0 && (
                        <span className="row gap-2">
                          {v.medals.slice(0, 2).map((m) => (
                            <span key={m} title={m} style={{ color: 'var(--gold-ink)' }}>
                              <Medal size={12} />
                            </span>
                          ))}
                        </span>
                      )}
                    </div>
                    <div className="row gap-8">
                      <div style={{ width: 90 }}>
                        <ProgressBar value={Math.min(100, (v.points / (ranking[0]?.points || 1)) * 100)} height={4} />
                      </div>
                      <span className="tiny" style={{ fontWeight: 500 }}>
                        {load[v.id] || 0} escalas no mês
                      </span>
                    </div>
                  </div>
                  <span className="strong" style={{ fontSize: 12.5 }}>
                    {v.points}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="col gap-16">
          <Card pad>
            <SectionTitle title="Por ministério" sub="Média de pontos por pessoa" />
            <RankBars items={depRanking} />
          </Card>

          <Card pad>
            <SectionTitle title="Como ganhar pontos" />
            <div className="col gap-10">
              {[
                ['Enviar disponibilidade no prazo', 15, 'mint'],
                ['Fazer check-in pontual', 10, 'lilac'],
                ['Cobrir troca de um colega', 40, 'peach'],
                ['Servir 3 meses seguidos', 60, 'gold'],
                ['Aceitar o termo no prazo', 5, 'sky'],
              ].map(([t, p]) => (
                <div className="row between" key={t as string} style={{ fontSize: 12.5 }}>
                  <span style={{ color: 'var(--ink-2)' }}>{t}</span>
                  <span className="strong" style={{ color: 'var(--gold-ink)' }}>
                    +{p}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card pad>
            <SectionTitle title="Medalhas disponíveis" sub="Reconhecimento saudável" />
            <div className="col gap-10">
              {MEDAL_LIBRARY.map((m) => {
                const has = me?.medals.includes(m.name);
                return (
                  <div className="row gap-10" key={m.name} style={{ opacity: has ? 1 : 0.72 }}>
                    <span
                      className="stat-icon"
                      style={{ width: 32, height: 32, marginBottom: 0, borderRadius: 10, background: `var(--${m.tone})`, color: `var(--${m.tone}-ink)` }}
                    >
                      {m.icon}
                    </span>
                    <div className="grow">
                      <div className="strong" style={{ fontSize: 12.5 }}>
                        {m.name}
                      </div>
                      <div className="tiny" style={{ fontWeight: 500 }}>
                        {m.desc}
                      </div>
                    </div>
                    {has && <Chip size="sm" tone="mint">conquistada</Chip>}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
};
