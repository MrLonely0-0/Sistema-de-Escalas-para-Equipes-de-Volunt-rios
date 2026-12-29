import React, { useState } from 'react';
import { Check, ClipboardCheck, ExternalLink, ShieldCheck, UserCheck, UserX, X, Sparkles, MessageCircle } from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { isValidPhone, messageGeneric, openWhatsApp } from '../lib/whatsapp';
import { Avatar, Btn, Card, Chip, EmptyState, Field, Modal, PageHead, SectionTitle, StatusBadge, Tabs } from '../components/ui';
import { formatDate, relativeTime } from '../lib/utils';
import { ID } from '../lib/types';

export const Approvals: React.FC = () => {
  const { db, approveVolunteer, rejectVolunteer, notify } = useApp();
  const look = useLookups();
  const [tab, setTab] = useState<'pending' | 'active' | 'inactive'>('pending');
  const [target, setTarget] = useState<ID | null>(null);
  const [selectedDeps, setSelectedDeps] = useState<ID[]>([]);
  const [selectedRoles, setSelectedRoles] = useState<ID[]>([]);

  const pending = db.volunteers.filter((v) => v.status === 'pending');
  const active = db.volunteers.filter((v) => v.status === 'active' && v.joinedAt >= new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10));
  const inactive = db.volunteers.filter((v) => v.status === 'inactive');

  const list = tab === 'pending' ? pending : tab === 'active' ? active : inactive;
  const vol = db.volunteers.find((v) => v.id === target);
  const submission = db.form.submissions.find((s) => s.volunteerId === target);

  const openApprove = (id: ID, depIds: ID[], roleIds: ID[]) => {
    setTarget(id);
    setSelectedDeps(depIds);
    setSelectedRoles(roleIds);
  };

  const rolesAvailable = db.roles.filter((r) => selectedDeps.includes(r.departmentId));

  return (
    <>
      <PageHead
        eyebrow="Pessoas"
        title="Triagem de cadastros"
        subtitle="Ninguém entra na escala sem aprovação. Avalie o perfil, converse com a pessoa e libere apenas as funções certas."
      >
        <Btn variant="outline" icon={<ExternalLink size={15} />} onClick={() => window.open(`${import.meta.env.BASE_URL}cadastro`, '_blank')}>
          Ver formulário público
        </Btn>
      </PageHead>

      <Tabs
        tabs={[
          { id: 'pending', label: 'Aguardando', count: pending.length },
          { id: 'active', label: 'Aprovados recentes', count: active.length },
          { id: 'inactive', label: 'Arquivados', count: inactive.length },
        ]}
        active={tab}
        onChange={(t) => setTab(t as typeof tab)}
      />

      <div className="col gap-12 mt-20">
        {list.length === 0 ? (
          <Card>
            <EmptyState
              icon={<ClipboardCheck size={24} />}
              title={tab === 'pending' ? 'Nenhum cadastro aguardando' : 'Nada por aqui'}
              description="Novos cadastros aparecem automaticamente quando alguém preenche o formulário público."
            />
          </Card>
        ) : (
          list.map((v) => {
            const sub = db.form.submissions.find((s) => s.volunteerId === v.id);
            return (
              <Card key={v.id} pad className="card-hover">
                <div className="row between wrap gap-12" style={{ alignItems: 'flex-start' }}>
                  <div className="row gap-12" style={{ minWidth: 260 }}>
                    <Avatar name={v.name} color={v.avatarColor} size={46} />
                    <div>
                      <div className="row gap-8 wrap">
                        <span className="strong" style={{ fontSize: 14.5 }}>
                          {v.name}
                        </span>
                        <StatusBadge status={v.status} />
                        {v.lgpdAcceptedAt && (
                          <Chip size="sm" tone="mint">
                            <ShieldCheck size={11} /> LGPD ok
                          </Chip>
                        )}
                      </div>
                      <div className="tiny mt-4" style={{ fontWeight: 500 }}>
                        {v.email} · {v.phone}
                      </div>
                      <div className="row gap-6 mt-8 wrap">
                        <Chip size="sm" style={{ background: look.dep(v.departmentIds[0])?.color + '16', color: look.dep(v.departmentIds[0])?.color }}>
                          {look.dep(v.departmentIds[0])?.name}
                        </Chip>
                        {v.baptized ? <Chip size="sm" tone="lilac">membro batizado</Chip> : <Chip size="sm" tone="gold">não batizado</Chip>}
                        {sub && <Chip size="sm">enviado {relativeTime(sub.submittedAt)}</Chip>}
                      </div>
                    </div>
                  </div>
                  <div className="row gap-8 wrap">
                    {v.status === 'pending' && (
                      <>
                        <Btn
                          size="sm"
                          variant="outline"
                          icon={<MessageCircle size={14} />}
                          onClick={() =>
                            isValidPhone(v.phone)
                              ? openWhatsApp(
                                  v.phone,
                                  messageGeneric(
                                    v.name,
                                    'Recebemos seu cadastro para servir na MEPB! Podemos conversar rapidinho para entender onde você se encaixa melhor?',
                                    db.settings,
                                  ),
                                )
                              : notify('Cadastro sem WhatsApp válido', 'danger')
                          }
                        >
                          Conversar
                        </Btn>
                        <Btn size="sm" variant="danger" icon={<UserX size={14} />} onClick={() => rejectVolunteer(v.id)}>
                          Arquivar
                        </Btn>
                        <Btn size="sm" variant="primary" icon={<UserCheck size={14} />} onClick={() => openApprove(v.id, v.departmentIds, v.roles.map((r) => r.roleId))}>
                          Aprovar
                        </Btn>
                      </>
                    )}
                    {v.status !== 'pending' && (
                      <Btn size="sm" variant="outline" onClick={() => openApprove(v.id, v.departmentIds, v.roles.map((r) => r.roleId))}>
                        Editar funções
                      </Btn>
                    )}
                  </div>
                </div>

                {(sub || v.notes) && (
                  <div className="grid c2 mt-16" style={{ gap: 14 }}>
                    <div className="card pad-sm" style={{ background: 'var(--surface-2)' }}>
                      <div className="tiny strong mb-8" style={{ color: 'var(--ink-2)' }}>
                        Respostas do formulário
                      </div>
                      <div className="col gap-6">
                        {[
                          ['Batizado', sub?.answers.f_baptized || (v.baptized ? 'Sim' : 'Não')],
                          ['Tempo de igreja', sub?.answers.f_time || '—'],
                          ['Célula', v.cellGroup || sub?.answers.f_cell || '—'],
                          ['Nascimento', v.birthDate ? formatDate(v.birthDate) : '—'],
                        ].map(([l, val]) => (
                          <div className="row between" key={l as string} style={{ fontSize: 12 }}>
                            <span className="muted">{l}</span>
                            <span className="strong">{val}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="card pad-sm" style={{ background: 'var(--surface-2)' }}>
                      <div className="tiny strong mb-8" style={{ color: 'var(--ink-2)' }}>
                        Experiência relatada
                      </div>
                      <p style={{ fontSize: 12, lineHeight: 1.6, color: 'var(--ink-2)' }}>
                        {sub?.answers.f_skill || v.notes || 'Não informado.'}
                      </p>
                    </div>
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>

      <Card pad className="mt-20" style={{ background: 'var(--grad-mesh), var(--surface)' }}>
        <SectionTitle title="Fluxo de triagem" />
        <div className="grid c4" style={{ gap: 16 }}>
          {[
            ['1. Cadastro', 'A pessoa preenche o formulário público pelo link ou QR Code.'],
            ['2. Avaliação', 'O líder do ministério analisa perfil, tempo de igreja e experiência.'],
            ['3. Conversa', 'Contato pelo WhatsApp antes de liberar qualquer função.'],
            ['4. Aprovação', 'Só então a pessoa entra na escala, apenas nas funções validadas.'],
          ].map(([t, d]) => (
            <div key={t}>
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

      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title="Aprovar voluntário"
        subtitle={vol ? `${vol.name} · escolha os ministérios e funções liberadas` : ''}
        footer={
          <>
            <Btn variant="ghost" onClick={() => setTarget(null)}>
              Cancelar
            </Btn>
            <Btn
              variant="primary"
              icon={<Check size={15} />}
              disabled={!selectedDeps.length || !selectedRoles.length}
              onClick={() => {
                if (target) approveVolunteer(target, selectedDeps, selectedRoles);
                setTarget(null);
              }}
            >
              Aprovar e liberar
            </Btn>
          </>
        }
      >
        {vol && (
          <div className="col gap-16" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="row gap-10">
              <Avatar name={vol.name} color={vol.avatarColor} size={40} />
              <div className="grow">
                <div className="strong">{vol.name}</div>
                <div className="tiny" style={{ fontWeight: 500 }}>
                  {submission ? `Cadastro enviado ${relativeTime(submission.submittedAt)}` : 'Cadastro manual'}
                </div>
              </div>
            </div>

            <Field label="Ministérios">
              <div className="row wrap gap-6">
                {db.departments.map((d) => {
                  const on = selectedDeps.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setSelectedDeps((prev) => (on ? prev.filter((x) => x !== d.id) : [...prev, d.id]));
                        setSelectedRoles((prev) => prev.filter((rid) => db.roles.find((r) => r.id === rid)?.departmentId !== d.id));
                      }}
                      className="chip"
                      style={{ cursor: 'pointer', height: 30, background: on ? d.color : d.color + '14', color: on ? '#fff' : d.color }}
                    >
                      {d.name}
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label="Funções liberadas" hint="A pessoa só poderá ser escalada nas funções marcadas">
              <div className="col gap-6" style={{ maxHeight: 260, overflowY: 'auto' }}>
                {rolesAvailable.map((r) => {
                  const on = selectedRoles.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRoles((prev) => (on ? prev.filter((x) => x !== r.id) : [...prev, r.id]))}
                      className="row between"
                      style={{
                        border: `1px solid ${on ? 'var(--primary)' : 'var(--line)'}`,
                        background: on ? 'var(--primary-050)' : 'var(--surface)',
                        borderRadius: 11,
                        padding: '8px 12px',
                        textAlign: 'left',
                      }}
                    >
                      <div>
                        <div className="strong" style={{ fontSize: 12.5 }}>
                          {r.name}
                        </div>
                        <div className="tiny" style={{ fontWeight: 500 }}>
                          {r.description.slice(0, 60)}...
                        </div>
                      </div>
                      <span
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 5,
                          background: on ? 'var(--primary)' : 'transparent',
                          border: on ? 0 : '1.5px solid var(--line-strong)',
                          display: 'grid',
                          placeItems: 'center',
                          color: '#fff',
                        }}
                      >
                        {on && <Check size={12} strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
                {!rolesAvailable.length && (
                  <span className="tiny" style={{ fontWeight: 500 }}>
                    Selecione um ministério para ver as funções.
                  </span>
                )}
              </div>
            </Field>

            <div className="card pad-sm" style={{ background: 'var(--mint)' }}>
              <div className="row gap-8" style={{ fontSize: 12, color: 'var(--mint-ink)', fontWeight: 600 }}>
                <Sparkles size={14} /> Ao aprovar, a pessoa aceita o termo digital e pode receber escalas no WhatsApp.
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};
