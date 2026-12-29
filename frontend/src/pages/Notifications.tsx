import React from 'react';
import { Bell, CalendarDays, CheckCheck, ClipboardCheck, HeartPulse, Repeat2, Settings2 } from 'lucide-react';
import { useApp } from '../lib/store';
import { Btn, Card, Chip, EmptyState, PageHead, SectionTitle } from '../components/ui';
import { relativeTime } from '../lib/utils';

const ICONS: Record<string, React.ReactNode> = {
  schedule: <CalendarDays size={17} />,
  swap: <Repeat2 size={17} />,
  approval: <ClipboardCheck size={17} />,
  care: <HeartPulse size={17} />,
  system: <Settings2 size={17} />,
};
const TONES: Record<string, string> = {
  schedule: 'lilac',
  swap: 'peach',
  approval: 'gold',
  care: 'rose',
  system: 'sky',
};

export const Notifications: React.FC = () => {
  const { db, markNotificationsRead } = useApp();
  const unread = db.notifications.filter((n) => !n.read).length;

  return (
    <>
      <PageHead eyebrow="Central" title="Notificações" subtitle="Tudo o que acontece nas escalas, nas trocas e no cuidado da equipe.">
        <Btn variant="outline" icon={<CheckCheck size={15} />} onClick={markNotificationsRead} disabled={!unread}>
          Marcar todas como lidas
        </Btn>
      </PageHead>

      <div className="grid side">
        <Card>
          <div className="card-head">
            <div>
              <h3 className="h3">Recentes</h3>
              <p className="sub" style={{ fontSize: 12.5 }}>
                {unread} não lidas de {db.notifications.length}
              </p>
            </div>
            <Chip tone={unread ? 'peach' : 'mint'} size="sm">
              <Bell size={12} /> {unread ? 'novidades' : 'em dia'}
            </Chip>
          </div>
          <div className="card-body" style={{ paddingTop: 8 }}>
            {db.notifications.length === 0 ? (
              <EmptyState icon={<Bell size={22} />} title="Nenhuma notificação" />
            ) : (
              <div className="col">
                {db.notifications.map((n) => (
                  <div
                    key={n.id}
                    className="row gap-12"
                    style={{
                      padding: '13px 0',
                      borderBottom: '1px solid var(--line)',
                      background: n.read ? undefined : 'transparent',
                    }}
                  >
                    <span
                      className="stat-icon"
                      style={{
                        width: 38,
                        height: 38,
                        marginBottom: 0,
                        borderRadius: 12,
                        background: `var(--${TONES[n.kind]})`,
                        color: `var(--${TONES[n.kind]}-ink)`,
                        flex: 'none',
                      }}
                    >
                      {ICONS[n.kind]}
                    </span>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row gap-6">
                        <span className="strong" style={{ fontSize: 13 }}>
                          {n.title}
                        </span>
                        {!n.read && <span style={{ width: 7, height: 7, borderRadius: 9, background: 'var(--accent)' }} />}
                      </div>
                      <div className="tiny mt-4" style={{ fontWeight: 500, lineHeight: 1.5 }}>
                        {n.body}
                      </div>
                    </div>
                    <span className="tiny nowrap" style={{ fontWeight: 500 }}>
                      {relativeTime(n.at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <div className="col gap-16">
          <Card pad>
            <SectionTitle title="Canais ativos" />
            <div className="col gap-10">
              {[
                ['WhatsApp oficial', db.settings.whatsappEnabled, 'Escalas, lembretes e trocas'],
                ['Push no app', db.settings.pushEnabled, 'Notificações em tempo real'],
                ['E-mail', true, 'Resumos semanais e termos'],
              ].map(([name, on, desc]) => (
                <div className="row between" key={name as string}>
                  <div>
                    <div className="strong" style={{ fontSize: 12.5 }}>
                      {name}
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {desc}
                    </div>
                  </div>
                  <Chip size="sm" tone={on ? 'mint' : undefined}>
                    {on ? 'ativo' : 'inativo'}
                  </Chip>
                </div>
              ))}
            </div>
          </Card>

          <Card pad>
            <SectionTitle title="Automações" />
            <div className="col gap-10">
              {[
                ['Lembrete da véspera', `${db.settings.reminderHours}h antes do culto`],
                ['Coleta de disponibilidade', `${db.settings.availabilityWindowDays} dias antes do fim do mês`],
                ['Alerta de cuidado', 'Quando humor cai 2 semanas seguidas'],
                ['Confirmação de escala', 'Ao publicar a escala do mês'],
              ].map(([t, d]) => (
                <div key={t} className="row between" style={{ fontSize: 12 }}>
                  <span className="strong">{t}</span>
                  <span className="tiny" style={{ fontWeight: 500 }}>
                    {d}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
};
