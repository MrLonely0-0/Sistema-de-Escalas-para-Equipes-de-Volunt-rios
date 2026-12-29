import React, { useState } from 'react';
import { Cake, Gift, MessageCircle, PartyPopper, Send, Sparkles } from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { Avatar, Btn, Card, Chip, EmptyState, PageHead, SectionTitle } from '../components/ui';
import { ageOf, daysUntilBirthday, formatDateLong, isBirthdayToday, monthLabel, MONTHS, todayISO } from '../lib/utils';

export const Birthdays: React.FC = () => {
  const { db, notify } = useApp();
  const look = useLookups();
  const [dep, setDep] = useState('all');

  const people = db.volunteers
    .filter((v) => v.status !== 'inactive' && v.birthDate)
    .filter((v) => dep === 'all' || v.departmentIds.includes(dep))
    .map((v) => ({ v, days: daysUntilBirthday(v.birthDate), age: ageOf(v.birthDate) + (daysUntilBirthday(v.birthDate) === 0 ? 0 : 1) }))
    .sort((a, b) => a.days - b.days);

  const today = people.filter((p) => p.days === 0);
  const thisMonth = people.filter((p) => p.days <= 31);
  const monthName = MONTHS[new Date().getMonth()];

  return (
    <>
      <PageHead
        eyebrow="Pessoas"
        title="Aniversariantes"
        subtitle="Celebrar é cuidado. Veja quem faz aniversário hoje e nos próximos dias."
      >
        <select className="select" style={{ width: 180, minHeight: 38, height: 38 }} value={dep} onChange={(e) => setDep(e.target.value)}>
          <option value="all">Todos os ministérios</option>
          {db.departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </PageHead>

      {today.length > 0 && (
        <Card pad style={{ background: 'linear-gradient(135deg, var(--gold), #fff 70%)', marginBottom: 20 }}>
          <div className="row gap-16 wrap">
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: 18,
                background: 'var(--surface)',
                display: 'grid',
                placeItems: 'center',
                color: 'var(--gold-ink)',
                flex: 'none',
                boxShadow: 'var(--sh-sm)',
              }}
            >
              <PartyPopper size={26} />
            </div>
            <div className="grow" style={{ minWidth: 220 }}>
              <div className="eyebrow" style={{ color: 'var(--gold-ink)' }}>
                Hoje é dia de festa
              </div>
              <h2 className="h2 mt-4">
                {today.map((p) => p.v.name.split(' ')[0]).join(', ')} {today.length > 1 ? 'fazem' : 'faz'} aniversário!
              </h2>
              <p className="sub mt-4" style={{ fontSize: 12.5 }}>
                Envie uma mensagem — pequenos gestos mantêm a equipe conectada.
              </p>
            </div>
            <Btn variant="primary" icon={<Send size={15} />} onClick={() => notify(`Parabéns enviado para ${today.map((p) => p.v.name.split(' ')[0]).join(', ')}`, 'success')}>
              Enviar parabéns
            </Btn>
          </div>
          <div className="row wrap gap-10 mt-16">
            {today.map(({ v, age }) => (
              <div key={v.id} className="row gap-8" style={{ background: 'var(--surface)', borderRadius: 999, padding: '4px 12px 4px 4px', border: '1px solid var(--line)' }}>
                <Avatar name={v.name} color={v.avatarColor} size={30} />
                <div>
                  <div className="strong" style={{ fontSize: 12.5 }}>
                    {v.name}
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    {age} anos · {look.dep(v.departmentIds[0])?.name}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid side">
        <Card pad>
          <SectionTitle title={`Próximos 30 dias`} sub={`${thisMonth.length} aniversariantes`} action={<Chip size="sm" tone="gold"><Cake size={12} /> {monthName}</Chip>} />
          <div className="col gap-6">
            {thisMonth.map(({ v, days, age }) => (
              <div key={v.id} className="row gap-12" style={{ padding: '9px 0', borderBottom: '1px solid var(--line)' }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: days <= 7 ? 'var(--gold)' : 'var(--surface-2)',
                    color: days <= 7 ? 'var(--gold-ink)' : 'var(--muted)',
                    display: 'grid',
                    placeItems: 'center',
                    textAlign: 'center',
                    flex: 'none',
                    border: days <= 7 ? 'none' : '1px solid var(--line)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1 }}>{Number(v.birthDate.slice(8, 10))}</div>
                    <div style={{ fontSize: 8, fontWeight: 700, textTransform: 'uppercase' }}>{MONTHS[Number(v.birthDate.slice(5, 7)) - 1].slice(0, 3)}</div>
                  </div>
                </div>
                <Avatar name={v.name} color={v.avatarColor} size={36} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="strong truncate" style={{ fontSize: 13 }}>
                    {v.name}
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    {look.dep(v.departmentIds[0])?.name} · completa {age} anos
                  </div>
                </div>
                <div className="row gap-6">
                  <Chip size="sm" tone={days === 0 ? 'gold' : days <= 7 ? 'peach' : undefined}>
                    {days === 0 ? 'hoje' : days === 1 ? 'amanhã' : `em ${days} dias`}
                  </Chip>
                  <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => notify(`Mensagem enviada para ${v.name.split(' ')[0]}`, 'success')} aria-label="Enviar mensagem">
                    <MessageCircle size={14} />
                  </button>
                </div>
              </div>
            ))}
            {!thisMonth.length && <EmptyState icon={<Cake size={22} />} title="Nenhum aniversário nos próximos dias" />}
          </div>
        </Card>

        <div className="col gap-16">
          <Card pad style={{ background: 'var(--grad-mesh), var(--surface)' }}>
            <div className="row gap-8" style={{ color: 'var(--primary)', fontWeight: 750, fontSize: 12.5 }}>
              <Sparkles size={15} /> Ideia de cuidado
            </div>
            <p className="sub mt-8" style={{ fontSize: 12.5, lineHeight: 1.6 }}>
              Crie o hábito de ligar para cada aniversariante do mês. Igrejas que celebram aniversários têm 27% mais
              retenção de voluntários.
            </p>
          </Card>

          <Card pad>
            <SectionTitle title="Todos os aniversários" sub="Ordenados por proximidade" />
            <div className="col gap-8" style={{ maxHeight: 380, overflowY: 'auto' }}>
              {people.slice(0, 20).map(({ v, days }) => (
                <div className="row between" key={v.id} style={{ fontSize: 12 }}>
                  <span className="row gap-6">
                    <Avatar name={v.name} color={v.avatarColor} size={22} />
                    <span className="strong">{v.name.split(' ').slice(0, 2).join(' ')}</span>
                  </span>
                  <span className="tiny" style={{ fontWeight: 500 }}>
                    {formatDateLong(v.birthDate).slice(4)}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card pad style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 30 }}>🎂</div>
            <div className="strong mt-8" style={{ fontSize: 13 }}>
              {people.length} aniversários cadastrados
            </div>
            <div className="tiny mt-4" style={{ fontWeight: 500 }}>
              Mantenha as datas atualizadas no perfil de cada voluntário.
            </div>
          </Card>
        </div>
      </div>
    </>
  );
};
