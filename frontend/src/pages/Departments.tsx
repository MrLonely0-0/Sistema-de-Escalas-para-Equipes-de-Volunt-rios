import React, { useState } from 'react';
import { BookOpen, Boxes, Check, ChevronRight, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { Avatar, Btn, Card, Chip, EmptyState, Field, Modal, PageHead, SectionTitle } from '../components/ui';
import { colorFor, uid } from '../lib/utils';
import { Department, FunctionRole } from '../lib/types';

export const Departments: React.FC = () => {
  const { db, saveDepartment, deleteDepartment, saveRole, deleteRole, notify } = useApp();
  const look = useLookups();
  const [selected, setSelected] = useState(db.departments[0]?.id || '');
  const [depDraft, setDepDraft] = useState<Department | null>(null);
  const [roleDraft, setRoleDraft] = useState<FunctionRole | null>(null);
  const [reqText, setReqText] = useState('');

  const dep = db.departments.find((d) => d.id === selected);
  const roles = db.roles.filter((r) => r.departmentId === selected);
  const members = db.volunteers.filter((v) => v.departmentIds.includes(selected) && v.status === 'active');

  const openRole = (role?: FunctionRole) => {
    if (role) {
      setRoleDraft(role);
      setReqText(role.requirements.join('\n'));
    } else {
      setRoleDraft({
        id: uid('role'),
        departmentId: selected,
        name: '',
        description: '',
        requirements: [],
        color: dep?.color || '#0A4E50',
        active: true,
        parentId: null,
      });
      setReqText('');
    }
  };

  return (
    <>
      <PageHead
        eyebrow="Estrutura"
        title="Ministérios & funções"
        subtitle="Espelhe a hierarquia real da igreja: departamentos, líderes, funções, subfunções e descritivo de cada cargo."
      >
        <Btn
          variant="primary"
          icon={<Plus size={16} />}
          onClick={() =>
            setDepDraft({
              id: uid('dep'),
              name: '',
              color: colorFor(String(Math.random())),
              icon: 'boxes',
              description: '',
              leaderId: '',
              leaderIds: [],
              active: true,
              createdAt: new Date().toISOString().slice(0, 10),
            })
          }
        >
          Novo ministério
        </Btn>
      </PageHead>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,.85fr) minmax(0,1.35fr)', alignItems: 'start' }}>
        <div className="col gap-10">
          {db.departments.map((d) => {
            const dRoles = db.roles.filter((r) => r.departmentId === d.id).length;
            const dMembers = db.volunteers.filter((v) => v.departmentIds.includes(d.id) && v.status === 'active').length;
            const leader = db.volunteers.find((v) => v.id === d.leaderId);
            return (
              <button
                key={d.id}
                onClick={() => setSelected(d.id)}
                className="card pad-sm card-hover"
                style={{
                  textAlign: 'left',
                  border: `1px solid ${selected === d.id ? d.color : 'var(--line)'}`,
                  background: selected === d.id ? d.color + '08' : 'var(--surface)',
                  cursor: 'pointer',
                }}
              >
                <div className="row gap-12">
                  <div style={{ width: 42, height: 42, borderRadius: 13, background: d.color + '18', color: d.color, display: 'grid', placeItems: 'center', flex: 'none' }}>
                    <Boxes size={19} />
                  </div>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="row gap-6">
                      <span className="strong truncate" style={{ fontSize: 13.5 }}>
                        {d.name}
                      </span>
                      <ChevronRight size={14} style={{ color: 'var(--muted)', marginLeft: 'auto' }} />
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {dRoles} funções · {dMembers} pessoas
                    </div>
                    <div className="row gap-6 mt-8">
                      {leader && <Avatar name={leader.name} color={leader.avatarColor} size={20} />}
                      <span className="tiny" style={{ fontWeight: 500 }}>
                        {leader ? `Líder: ${leader.name.split(' ').slice(0, 2).join(' ')}` : 'Sem líder definido'}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {dep ? (
          <div className="col gap-16">
            <Card pad style={{ background: `linear-gradient(160deg, ${dep.color}12, var(--surface) 60%)` }}>
              <div className="row between wrap gap-12">
                <div>
                  <div className="row gap-8">
                    <h2 className="h2">{dep.name}</h2>
                    <Chip size="sm" tone="mint">
                      ativo
                    </Chip>
                  </div>
                  <p className="sub mt-8" style={{ fontSize: 13, maxWidth: 460 }}>
                    {dep.description}
                  </p>
                </div>
                <div className="row gap-6">
                  <button className="icon-btn" onClick={() => setDepDraft(dep)} aria-label="Editar ministério">
                    <Pencil size={15} />
                  </button>
                  <button
                    className="icon-btn"
                    style={{ color: 'var(--danger)' }}
                    onClick={() => {
                      deleteDepartment(dep.id);
                      setSelected(db.departments.find((d) => d.id !== dep.id)?.id || '');
                    }}
                    aria-label="Excluir ministério"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div className="row gap-16 mt-16 wrap">
                <div className="row gap-8">
                  <span className="stat-icon" style={{ width: 30, height: 30, marginBottom: 0, background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 9, color: 'var(--primary)' }}>
                    <Users size={14} />
                  </span>
                  <div>
                    <div className="strong" style={{ fontSize: 13 }}>
                      {members.length}
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      voluntários ativos
                    </div>
                  </div>
                </div>
                <div className="row gap-8">
                  <span className="stat-icon" style={{ width: 30, height: 30, marginBottom: 0, background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 9, color: 'var(--accent)' }}>
                    <BookOpen size={14} />
                  </span>
                  <div>
                    <div className="strong" style={{ fontSize: 13 }}>
                      {roles.length}
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      funções cadastradas
                    </div>
                  </div>
                </div>
                <div className="row gap-6">
                  {dep.leaderIds.map((id) => {
                    const l = db.volunteers.find((v) => v.id === id);
                    return l ? (
                      <div key={id} className="row gap-6" style={{ background: 'var(--surface)', borderRadius: 999, padding: '3px 9px 3px 3px', border: '1px solid var(--line)' }}>
                        <Avatar name={l.name} color={l.avatarColor} size={20} />
                        <span className="tiny strong">{l.name.split(' ')[0]}</span>
                      </div>
                    ) : null;
                  })}
                </div>
              </div>
            </Card>

            <Card pad>
              <SectionTitle
                title="Funções e subfunções"
                sub="Cada função carrega o descritivo que o voluntário vê antes de servir"
                action={<Btn size="sm" variant="soft" icon={<Plus size={14} />} onClick={() => openRole()}>Nova função</Btn>}
              />
              <div className="col gap-8">
                {roles.map((r) => {
                  const approved = db.volunteers.filter((v) => v.roles.some((x) => x.roleId === r.id)).length;
                  return (
                    <div key={r.id} style={{ border: '1px solid var(--line)', borderRadius: 14, padding: 14 }}>
                      <div className="row between gap-12" style={{ alignItems: 'flex-start' }}>
                        <div className="row gap-10">
                          <span style={{ width: 4, height: 34, borderRadius: 4, background: r.color, flex: 'none' }} />
                          <div>
                            <div className="row gap-6">
                              <span className="strong" style={{ fontSize: 13 }}>
                                {r.name}
                              </span>
                              <Chip size="sm" tone="lilac">
                                {approved} aptos
                              </Chip>
                            </div>
                            <div className="tiny mt-4" style={{ fontWeight: 500, maxWidth: 480 }}>
                              {r.description}
                            </div>
                          </div>
                        </div>
                        <div className="row gap-4">
                          <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => openRole(r)} aria-label="Editar função">
                            <Pencil size={13} />
                          </button>
                          <button className="icon-btn" style={{ width: 28, height: 28, color: 'var(--danger)' }} onClick={() => deleteRole(r.id)} aria-label="Excluir função">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                      {r.requirements.length > 0 && (
                        <div className="row wrap gap-6 mt-12" style={{ paddingLeft: 14 }}>
                          {r.requirements.map((req) => (
                            <span key={req} className="chip sm" style={{ background: 'var(--surface-2)', color: 'var(--ink-2)' }}>
                              <Check size={10} /> {req}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                {!roles.length && <EmptyState icon={<Boxes size={22} />} title="Nenhuma função cadastrada" description="Cadastre as funções necessárias para a operação deste ministério." />}
              </div>
            </Card>

            <Card pad>
              <SectionTitle title="Equipe do ministério" sub={`${members.length} voluntários ativos`} />
              <div className="row wrap gap-8">
                {members.slice(0, 12).map((m) => (
                  <div key={m.id} className="row gap-6" style={{ background: 'var(--surface-2)', borderRadius: 999, padding: '3px 10px 3px 3px' }}>
                    <Avatar name={m.name} color={m.avatarColor} size={22} />
                    <span className="tiny strong">{m.name.split(' ').slice(0, 2).join(' ')}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        ) : (
          <Card>
            <EmptyState icon={<Boxes size={24} />} title="Selecione um ministério" />
          </Card>
        )}
      </div>

      {/* modal departamento */}
      <Modal
        open={!!depDraft}
        onClose={() => setDepDraft(null)}
        title={db.departments.some((d) => d.id === depDraft?.id) ? 'Editar ministério' : 'Novo ministério'}
        footer={
          <>
            <Btn variant="ghost" onClick={() => setDepDraft(null)}>
              Cancelar
            </Btn>
            <Btn
              variant="primary"
              disabled={!depDraft?.name}
              onClick={() => {
                if (depDraft) {
                  saveDepartment(depDraft);
                  setSelected(depDraft.id);
                }
                setDepDraft(null);
              }}
            >
              Salvar ministério
            </Btn>
          </>
        }
      >
        {depDraft && (
          <div className="col gap-14" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field label="Nome" required>
              <input className="input" value={depDraft.name} onChange={(e) => setDepDraft({ ...depDraft, name: e.target.value })} placeholder="Louvor" />
            </Field>
            <Field label="Descrição">
              <textarea className="textarea" value={depDraft.description} onChange={(e) => setDepDraft({ ...depDraft, description: e.target.value })} />
            </Field>
            <Field label="Cor">
              <div className="row gap-8 wrap">
                {['#0A4E50', '#349194', '#4F8C88', '#2F7D5B', '#51181E', '#6C2027', '#A98F5F', '#042120'].map((c) => (
                  <button
                    key={c}
                    onClick={() => setDepDraft({ ...depDraft, color: c })}
                    style={{ width: 30, height: 30, borderRadius: 9, background: c, border: depDraft.color === c ? '2.5px solid var(--ink)' : '2.5px solid transparent' }}
                    aria-label={c}
                  />
                ))}
              </div>
            </Field>
            <Field label="Líderes">
              <div className="row wrap gap-6">
                {db.volunteers
                  .filter((v) => v.status === 'active')
                  .map((v) => {
                    const on = depDraft.leaderIds.includes(v.id);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() =>
                          setDepDraft({
                            ...depDraft,
                            leaderIds: on ? depDraft.leaderIds.filter((x) => x !== v.id) : [...depDraft.leaderIds, v.id],
                            leaderId: on ? depDraft.leaderId : v.id,
                          })
                        }
                        className="chip"
                        style={{ cursor: 'pointer', height: 30, background: on ? 'var(--primary)' : 'var(--surface-2)', color: on ? 'var(--on-primary)' : 'var(--ink-2)' }}
                      >
                        <Avatar name={v.name} color={v.avatarColor} size={18} /> {v.name.split(' ')[0]}
                      </button>
                    );
                  })}
              </div>
            </Field>
          </div>
        )}
      </Modal>

      {/* modal função */}
      <Modal
        open={!!roleDraft}
        onClose={() => setRoleDraft(null)}
        title={db.roles.some((r) => r.id === roleDraft?.id) ? 'Editar função' : 'Nova função'}
        subtitle="O descritivo é exibido ao voluntário no app."
        wide
        footer={
          <>
            <Btn variant="ghost" onClick={() => setRoleDraft(null)}>
              Cancelar
            </Btn>
            <Btn
              variant="primary"
              disabled={!roleDraft?.name}
              onClick={() => {
                if (roleDraft) {
                  saveRole({
                    ...roleDraft,
                    requirements: reqText.split('\n').map((s) => s.trim()).filter(Boolean),
                  });
                }
                setRoleDraft(null);
              }}
            >
              Salvar função
            </Btn>
          </>
        }
      >
        {roleDraft && (
          <div className="col gap-14" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="grid c2" style={{ gap: 12 }}>
              <Field label="Nome da função" required>
                <input className="input" value={roleDraft.name} onChange={(e) => setRoleDraft({ ...roleDraft, name: e.target.value })} placeholder="Guitarrista" />
              </Field>
              <Field label="Ministério">
                <select className="select" value={roleDraft.departmentId} onChange={(e) => setRoleDraft({ ...roleDraft, departmentId: e.target.value })}>
                  {db.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Descritivo da função">
              <textarea
                className="textarea"
                value={roleDraft.description}
                onChange={(e) => setRoleDraft({ ...roleDraft, description: e.target.value })}
                placeholder="Executa guitarra base e solos conforme o repertório definido pelo ministro de louvor."
              />
            </Field>
            <Field label="Requisitos e combinados" hint="Um por linha — horário de chegada, vestimenta, equipamentos">
              <textarea
                className="textarea"
                value={reqText}
                onChange={(e) => setReqText(e.target.value)}
                placeholder={'Chegar 40 min antes\nTer pedalboard própria\nCódigo de vestimenta do culto'}
              />
            </Field>
            <Field label="Cor">
              <div className="row gap-8 wrap">
                {['#0A4E50', '#349194', '#4F8C88', '#2A6F74', '#2F6E68', '#51181E', '#A98F5F', '#6D5A2F'].map((c) => (
                  <button
                    key={c}
                    onClick={() => setRoleDraft({ ...roleDraft, color: c })}
                    style={{ width: 28, height: 28, borderRadius: 8, background: c, border: roleDraft.color === c ? '2.5px solid var(--ink)' : '2.5px solid transparent' }}
                    aria-label={c}
                  />
                ))}
              </div>
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
};
