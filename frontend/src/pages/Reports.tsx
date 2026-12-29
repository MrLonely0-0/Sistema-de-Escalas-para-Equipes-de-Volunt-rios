import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  BarChart3,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Repeat2,
  TrendingUp,
  Users,
  UserX,
} from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { loadOf, scheduleHealth } from '../lib/scheduler';
import { Btn, Card, Chip, PageHead, ProgressBar, SectionTitle, StatCard } from '../components/ui';
import { BarChart, Donut, RankBars, TrendChart } from '../components/ui/charts';
import { downloadFile, monthKey, monthLabel, monthLabelShort, percent, shiftMonth, toCSV, todayISO } from '../lib/utils';

export const Reports: React.FC = () => {
  const { db, notify } = useApp();
  const look = useLookups();
  const [month, setMonth] = useState(monthKey(todayISO()));

  const health = scheduleHealth(db, month);
  const monthEvents = db.events.filter((e) => e.date.startsWith(month));
  const allSlots = monthEvents.flatMap((e) => e.slots);
  const absent = allSlots.filter((s) => s.status === 'absent').length;
  const checkedIn = allSlots.filter((s) => s.status === 'checked_in').length;
  const absentRate = allSlots.length ? Math.round((absent / allSlots.length) * 100) : 0;
  const swapsThisMonth = db.swaps.filter((s) => {
    const evt = db.events.find((e) => e.id === s.eventId);
    return evt?.date.startsWith(month);
  });

  const lastMonths = useMemo(() => {
    const arr: string[] = [];
    let m = month;
    for (let i = 0; i < 5; i++) {
      arr.unshift(m);
      m = shiftMonth(m, -1);
    }
    return arr;
  }, [month]);

  const coverageSeries = lastMonths.map((m) => scheduleHealth(db, m).coverage || 0);
  const eventsSeries = lastMonths.map((m) => scheduleHealth(db, m).events);

  const depStats = db.departments.map((d) => {
    const slots = allSlots.filter((s) => s.departmentId === d.id);
    const filled = slots.filter((s) => s.volunteerId).length;
    const abs = slots.filter((s) => s.status === 'absent').length;
    const swaps = swapsThisMonth.filter((s) => look.role(s.roleId)?.departmentId === d.id).length;
    return { dep: d, slots: slots.length, filled, abs, swaps, coverage: percent(filled, slots.length) };
  });

  const load = loadOf(db, month);
  const topLoad = Object.entries(load).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const noLoad = db.volunteers.filter((v) => v.status === 'active' && !load[v.id]);

  const exportReport = () => {
    const rows: (string | number)[][] = [['Relatório', monthLabel(month)], [], ['Ministério', 'Vagas', 'Preenchidas', 'Cobertura %', 'Ausências', 'Trocas']];
    depStats.forEach((s) => rows.push([s.dep.name, s.slots, s.filled, s.coverage, s.abs, s.swaps]));
    rows.push([], ['Voluntário', 'Escalas no mês', 'Pontos', 'Presenças', 'Faltas']);
    Object.entries(load)
      .sort((a, b) => b[1] - a[1])
      .forEach(([id, n]) => {
        const v = look.vol(id);
        rows.push([v?.name || '', n, v?.points || 0, v?.checkIns || 0, v?.absences || 0]);
      });
    downloadFile(`relatorio-${month}.csv`, toCSV(rows));
    notify('Relatório exportado em CSV');
  };

  return (
    <>
      <PageHead
        eyebrow="Gestão"
        title="Relatórios de saúde da escala"
        subtitle="Cobertura, absenteísmo, trocas e sobrecarga — os números que ajudam a cuidar melhor da equipe."
      >
        <div className="row gap-4">
          <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mês anterior">
            <ChevronLeft size={18} />
          </button>
          <span className="chip lg" style={{ background: 'var(--surface)', border: '1px solid var(--line)', minWidth: 150, justifyContent: 'center' }}>
            {monthLabel(month)}
          </span>
          <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Mês seguinte">
            <ChevronRight size={18} />
          </button>
        </div>
        <Btn variant="primary" icon={<ArrowDownToLine size={15} />} onClick={exportReport}>
          Exportar relatório
        </Btn>
      </PageHead>

      <div className="grid c4">
        <StatCard label="Cobertura da escala" value={`${health.coverage}%`} icon={<CalendarCheck2 size={18} />} tone="mint" trend={{ value: '+6 pontos no mês', up: true }} />
        <StatCard label="Taxa de absenteísmo" value={`${absentRate}%`} icon={<UserX size={18} />} tone="rose" hint={`${absent} ausências registradas`} />
        <StatCard label="Trocas no mês" value={swapsThisMonth.length} icon={<Repeat2 size={18} />} tone="peach" hint={`${swapsThisMonth.filter((s) => s.status === 'approved').length} concluídas`} />
        <StatCard label="Vagas descobertas" value={health.open} icon={<AlertTriangle size={18} />} tone="gold" hint={`${health.notUsed} voluntários sem servir`} />
      </div>

      <div className="grid side mt-20">
        <div className="col gap-16">
          <Card pad>
            <SectionTitle
              title="Evolução da cobertura"
              sub="Últimos 5 meses"
              action={<Chip tone="mint" size="sm"><TrendingUp size={12} /> tendência de alta</Chip>}
            />
            <TrendChart data={coverageSeries} height={170} showGrid />
            <div className="row between mt-8">
              {lastMonths.map((m) => (
                <div key={m} className="col" style={{ alignItems: 'center' }}>
                  <span className="tiny" style={{ fontWeight: 600 }}>
                    {coverageSeries[lastMonths.indexOf(m)]}%
                  </span>
                  <span className="tiny" style={{ fontSize: 10, fontWeight: 500 }}>
                    {monthLabelShort(m)}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card pad>
            <SectionTitle title="Cultos por mês" sub="Volume de eventos realizados e previstos" />
            <BarChart data={lastMonths.map((m) => ({ label: monthLabelShort(m), value: eventsSeries[lastMonths.indexOf(m)] }))} height={140} />
          </Card>

          <Card pad>
            <SectionTitle title="Ministérios" sub="Cobertura, ausências e trocas" />
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Ministério</th>
                    <th style={{ textAlign: 'center' }}>Vagas</th>
                    <th style={{ textAlign: 'center' }}>Preenchidas</th>
                    <th style={{ minWidth: 120 }}>Cobertura</th>
                    <th style={{ textAlign: 'center' }}>Ausências</th>
                    <th style={{ textAlign: 'center' }}>Trocas</th>
                  </tr>
                </thead>
                <tbody>
                  {depStats.map((s) => (
                    <tr key={s.dep.id}>
                      <td>
                        <div className="row gap-6">
                          <span style={{ width: 7, height: 7, borderRadius: 8, background: s.dep.color }} />
                          <span className="strong" style={{ fontSize: 12.5 }}>
                            {s.dep.name}
                          </span>
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>{s.slots}</td>
                      <td style={{ textAlign: 'center' }}>{s.filled}</td>
                      <td>
                        <div className="row gap-8">
                          <div style={{ flex: 1 }}>
                            <ProgressBar value={s.coverage} height={5} tone={s.coverage > 85 ? 'mint' : s.coverage > 60 ? 'default' : 'accent'} />
                          </div>
                          <span className="tiny strong">{s.coverage}%</span>
                        </div>
                      </td>
                      <td style={{ textAlign: 'center', color: s.abs ? 'var(--danger)' : undefined, fontWeight: 600 }}>{s.abs}</td>
                      <td style={{ textAlign: 'center' }}>{s.swaps}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="col gap-16">
          <Card pad>
            <SectionTitle title="Composição das vagas" sub={`${allSlots.length} vagas no mês`} />
            <div className="row gap-16" style={{ alignItems: 'center' }}>
              <Donut
                size={130}
                thickness={14}
                segments={[
                  { value: checkedIn, color: '#16976B' },
                  { value: allSlots.filter((s) => s.status === 'confirmed').length, color: '#0A4E50' },
                  { value: allSlots.filter((s) => s.status === 'assigned').length, color: '#81B4B1' },
                  { value: allSlots.filter((s) => s.status === 'open').length, color: '#51181E' },
                  { value: absent, color: '#D94550' },
                ]}
                center={
                  <div>
                    <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--font-display)' }}>{health.coverage}%</div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      cobertura
                    </div>
                  </div>
                }
              />
              <div className="col gap-8 grow">
                {[
                  ['Presentes', checkedIn, '#16976B'],
                  ['Confirmadas', allSlots.filter((s) => s.status === 'confirmed').length, '#0A4E50'],
                  ['Escaladas', allSlots.filter((s) => s.status === 'assigned').length, '#81B4B1'],
                  ['Em aberto', allSlots.filter((s) => s.status === 'open').length, '#51181E'],
                  ['Ausências', absent, '#D94550'],
                ].map(([l, v, c]) => (
                  <div className="row gap-6" key={l as string}>
                    <span style={{ width: 8, height: 8, borderRadius: 3, background: c as string }} />
                    <span className="tiny grow" style={{ fontWeight: 600 }}>
                      {l}
                    </span>
                    <span className="tiny strong">{v as number}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card pad>
            <SectionTitle title="Voluntários mais escalados" sub="Atenção à sobrecarga" action={<Chip size="sm" tone={topLoad[0]?.[1] >= 5 ? 'rose' : 'mint'}>{topLoad[0]?.[1] || 0}x máx.</Chip>} />
            <RankBars
              items={topLoad.map(([id, n]) => ({
                label: look.vol(id)?.name.split(' ').slice(0, 2).join(' ') || '',
                value: n,
                color: n >= 5 ? 'var(--accent)' : 'var(--primary)',
                note: `${look.vol(id)?.checkIns || 0} presenças`,
              }))}
              suffix="x"
            />
          </Card>

          <Card pad>
            <SectionTitle title="Ociosos no mês" sub="Podem ser convidados" action={<Chip tone="sky" size="sm"><Users size={12} /> {noLoad.length}</Chip>} />
            <div className="col gap-8">
              {noLoad.slice(0, 6).map((v) => (
                <div className="row between" key={v.id} style={{ fontSize: 12 }}>
                  <span className="strong">{v.name}</span>
                  <span className="tiny" style={{ fontWeight: 500 }}>
                    {look.dep(v.departmentIds[0])?.name}
                  </span>
                </div>
              ))}
              {!noLoad.length && <span className="tiny">Todos já serviram neste mês.</span>}
            </div>
          </Card>

          <Card pad style={{ background: 'var(--surface-2)' }}>
            <div className="row gap-8 strong" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
              <BarChart3 size={15} /> Recomendações
            </div>
            <div className="col gap-8 mt-12">
              {[
                health.open > 0 ? `${health.open} vagas em aberto: rode a escala automática.` : 'Escala completa neste mês. Bom trabalho!',
                topLoad[0]?.[1] >= 5 ? `${look.vol(topLoad[0][0])?.name.split(' ')[0]} está com carga alta — considere redistribuir.` : 'Carga equilibrada entre a equipe.',
                noLoad.length ? `${noLoad.length} voluntários ainda sem servir.` : 'Todos os ativos já serviram.',
              ].map((t) => (
                <div className="row gap-6" key={t} style={{ fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.5 }}>
                  <span style={{ width: 5, height: 5, borderRadius: 9, background: 'var(--primary)', flex: 'none', marginTop: 6 }} />
                  {t}
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
};
