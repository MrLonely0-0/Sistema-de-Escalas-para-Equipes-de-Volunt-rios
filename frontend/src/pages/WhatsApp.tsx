import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox, MessageCircle, MessagesSquare, ShieldAlert, Smartphone } from 'lucide-react';
import { useApp } from '../lib/store';
import { Avatar, Btn, Card, Chip, PageHead, SectionTitle, Tabs } from '../components/ui';
import { WhatsAppConnect } from '../components/WhatsAppConnect';
import { WhatsAppMessenger } from '../components/WhatsAppMessenger';
import { WhatsAppLog } from '../components/WhatsAppLog';
import { WhatsAppChats } from '../components/WhatsAppChats';
import { isValidPhone } from '../lib/whatsapp';

/**
 * Aba dedicada ao WhatsApp: conexão (QR Code), envio de boas-vindas/comunicados
 * e quem está alcançável. Tudo o que sai daqui passa pela fila do serviço em
 * `whatsapp/` — o navegador nunca dispara mensagem direto.
 */
export const WhatsApp: React.FC = () => {
  const { db, role } = useApp();
  const [tab, setTab] = useState('mensagens');

  const reachable = useMemo(
    () => db.volunteers.filter((v) => v.status !== 'inactive' && isValidPhone(v.phone)),
    [db.volunteers],
  );
  const withoutPhone = useMemo(
    () => db.volunteers.filter((v) => v.status !== 'inactive' && !isValidPhone(v.phone)),
    [db.volunteers],
  );

  return (
    <>
      <PageHead
        eyebrow="Comunicação"
        title="WhatsApp"
        subtitle="Um número conectado por QR Code: lembretes de escala, boas-vindas e comunicados — sem custo por mensagem."
      />

      <Tabs
        tabs={[
          { id: 'mensagens', label: 'Conexão e mensagens', icon: <Inbox size={15} /> },
          { id: 'conversas', label: 'Conversas', icon: <MessagesSquare size={15} /> },
        ]}
        active={tab}
        onChange={setTab}
      />

      {role !== 'admin' && (
        <div className="au-alert" style={{ background: 'var(--gold-050, #fbf4e4)', color: 'var(--gold-ink, #6b5320)' }}>
          <ShieldAlert size={16} />
          <span>Apenas o ADM Master ou um administrador pode usar a integração do WhatsApp.</span>
        </div>
      )}

      {tab === 'conversas' && (
        <div className="grid side mt-20">
          <WhatsAppChats />
          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Como as conversas aparecem aqui" />
              <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.75 }}>
                1. O WhatsApp precisa estar <strong>conectado</strong> (QR Code lido na aba de conexão).<br />
                2. Ao ler o QR, o celular envia o <strong>histórico</strong> de conversas e contatos — é o que enche o
                espelho de início. Depois disso, tudo o que entra e sai é gravado em tempo real.<br />
                3. Clique na conversa para ler e responder. Grupos aparecem na lista (somente leitura).<br />
                4. Conversas antigas: se a lista estiver vazia e o WhatsApp já estava pareado antes desta versão,
                desconecte e leia o QR de novo — o WhatsApp só manda histórico no pareamento.
              </div>
              <div className="tiny mt-12" style={{ fontWeight: 500, lineHeight: 1.6 }}>
                Quem responde pelo próprio celular (o número está no aparelho da igreja) também aparece aqui, desde que o
                app esteja conectado.
              </div>
            </Card>
            <Card pad>
              <SectionTitle title="Bilhete do dia" />
              <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.7 }}>
                Se alguém avisar por aqui que não pode servir, registre a troca em <strong>Trocas</strong> — assim a
                escala fica correta para todo mundo.
              </div>
              <div className="mt-12">
                <Btn size="xs" variant="outline" icon={<MessageCircle size={13} />} onClick={() => setTab('mensagens')}>
                  Enviar uma mensagem para a equipe
                </Btn>
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'mensagens' && (
      <div className="grid side mt-20">
        <div className="col gap-16">
          <WhatsAppConnect />
          <WhatsAppMessenger />
        </div>

        <div className="col gap-16">
          <Card pad>
            <SectionTitle title="Quem está alcançável" sub="Só entra no envio quem tem WhatsApp válido" />
            <div className="row gap-16">
              <div>
                <div className="stat-value" style={{ fontSize: 24 }}>
                  {reachable.length}
                </div>
                <div className="tiny" style={{ fontWeight: 600 }}>
                  com WhatsApp
                </div>
              </div>
              <div>
                <div
                  className="stat-value"
                  style={{ fontSize: 24, color: withoutPhone.length ? 'var(--danger)' : undefined }}
                >
                  {withoutPhone.length}
                </div>
                <div className="tiny" style={{ fontWeight: 600 }}>
                  sem número
                </div>
              </div>
            </div>
            <div className="col gap-6 mt-16">
              {withoutPhone.slice(0, 8).map((v) => (
                <div className="row between" key={v.id} style={{ fontSize: 12 }}>
                  <Link to={`/app/voluntarios/${v.id}`} className="row gap-6" style={{ color: 'inherit' }}>
                    <Avatar name={v.name} color={v.avatarColor} size={22} />
                    <span className="strong">{v.name.split(' ').slice(0, 2).join(' ')}</span>
                  </Link>
                  <Chip size="sm" tone="gold">
                    cadastrar
                  </Chip>
                </div>
              ))}
              {withoutPhone.length > 8 && (
                <div className="tiny" style={{ fontWeight: 500 }}>
                  e mais {withoutPhone.length - 8}…
                </div>
              )}
              {!db.volunteers.length && (
                <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.6, color: 'var(--danger)' }}>
                  Nenhum voluntário carregado. Vá em Configurações → Dados → Recarregar do banco.
                </div>
              )}
              {db.volunteers.length > 0 && !withoutPhone.length && (
                <div className="tiny" style={{ fontWeight: 500 }}>
                  Todos os voluntários ativos têm WhatsApp cadastrado. 🎉
                </div>
              )}
            </div>
          </Card>

          <WhatsAppLog />

          <Card pad>
            <SectionTitle title="O que já sai sozinho" />
            <div className="col gap-10">
              {[
                ['Escala publicada', 'Aviso com links de confirmar presença e registrar indisponibilidade'],
                ['Lembrete D-1', 'Um dia antes do culto, no horário definido em Configurações'],
                ['No dia do culto', 'Reforço na manhã do evento'],
                ['Culto cancelado', 'Aviso imediato para quem estava escalado'],
              ].map(([t, d]) => (
                <div key={t}>
                  <div className="strong" style={{ fontSize: 12.5 }}>
                    {t}
                  </div>
                  <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.5 }}>
                    {d}
                  </div>
                </div>
              ))}
            </div>
            <div className="row gap-6 mt-12">
              <Smartphone size={13} style={{ color: 'var(--muted)' }} />
              <span className="tiny" style={{ fontWeight: 500 }}>
                Use um número secundário da igreja e mantenha o tom humano.
              </span>
            </div>
            <div className="row gap-6 mt-8">
              <MessageCircle size={13} style={{ color: 'var(--muted)' }} />
              <span className="tiny" style={{ fontWeight: 500 }}>
                Os botões <strong>Cobrar</strong> em Disponibilidade e <strong>Chamar no WhatsApp</strong> em Acessos
                também usam este número quando ele está conectado.
              </span>
            </div>
          </Card>
        </div>
      </div>
      )}
    </>
  );
};
