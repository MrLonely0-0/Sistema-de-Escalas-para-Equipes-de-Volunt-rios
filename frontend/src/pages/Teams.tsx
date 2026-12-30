import React, { useState } from 'react';
import { Check, Pencil, Plus, Tag as TagIcon, Trash2, Users, UsersRound } from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { Avatar, Btn, Card, Chip, EmptyState, Field, Modal, PageHead, SectionTitle, Tabs } from '../components/ui';
import { uid } from '../lib/utils';
import { Tag, TeamGroup } from '../lib/types';

const TAG_GROUPS: { id: Tag['group']; label: string; hint: string }[] = [
  { id: 'disponibilidade', label: 'Disponibilidade', hint: 'Quando a pessoa pode servir' },
  { id: 'perfil', label: 'Perfil', hint: 'Nível de experiência e maturidade' },
  { id: 'logistica', label: 'Logística', hint: 'Transporte, família, carona' },
  { id: 'cuidado', label: 'Cuidado', hint: 'Atenção pastoral e reconhecimento' },
];

export const Teams: React.FC = () => {
  const { db, role, saveTeam, deleteTeam, saveTag, deleteTag } = useApp();
  const isManager = role === 'admin' || role === 'leader';
  const look = useLookups();
  const [tab, setTab] = useState<'teams' | 'tags'>('teams');
  const [teamDraft, setTeamDraft] = useState<TeamGroup | null>(null);
  const [tagDraft, setTagDraft] = useState<Tag | null>(null);

  const active = db.volunteers.filter((v) => v.status === 'active');

  return (
    <>
      <PageHead
        eyebrow="Pessoas"
        title="Times & tags"
        subtitle="Agrupe quem sempre serve junto e marque perfis para filtrar na hora de escalar."
      >
        {isManager && (tab === 'teams' ? (
          <Btn
            variant="primary"
            icon={<Plus size={16} />}
            onClick={() =>
              setTeamDraft({ id: uid('team'), name: '', departmentId: db.departments[0]?.id ?? '', memberIds: [], note: '' })
            }
          >
            Novo time
          </Btn>
        ) : (
          <Btn variant="primary" icon={<Plus size={16} />} onClick={() => setTagDraft({ id: uid('tag'), name: '', color: '#349194', group: 'perfil' })}>
            Nova tag
          </Btn>
        ))}
      </PageHead>

      <Tabs
        tabs={[
          { id: 'teams', label: 'Times fechados', icon: <UsersRound size={15} />, count: db.teams.length },
          { id: 'tags', label: 'Tags', icon: <TagIcon size={15} />, count: db.tags.length },
        ]}
        active={tab}
        onChange={(t) => setTab(t as typeof tab)}
      />

      {tab === 'teams' ? (
        <div className="grid c2 mt-20">
          {db.teams.map((team) => {
            const members = team.memberIds.map((id) => db.volunteers.find((v) => v.id === id)).filter(Boolean);
            return (
              <Card key={team.id} pad className="card-hover">
                <div className="row between" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div className="row gap-8">
                      <h3 className="h3">{team.name}</h3>
                      <Chip size="sm" style={{ background: look.dep(team.departmentId)?.color + '16', color: look.dep(team.departmentId)?.color }}>
                        {look.dep(team.departmentId)?.name}
                      </Chip>
                    </div>
                    <div className="tiny mt-4" style={{ fontWeight: 500 }}>
                      {members.length} integrantes
                    </div>
                  </div>
                  {isManager && (
                    <div className="row gap-4">
                      <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => setTeamDraft(team)} aria-label="Editar">
                        <Pencil size={14} />
                      </button>
                      <button className="icon-btn" style={{ width: 32, height: 32, color: 'var(--danger)' }} onClick={() => deleteTeam(team.id)} aria-label="Excluir">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>

                <div className="row wrap gap-6 mt-16">
                  {members.slice(0, 5).map((m) => (
                    <div key={m!.id} className="row gap-6" style={{ background: 'var(--surface-2)', borderRadius: 999, padding: '3px 10px 3px 3px' }}>
                      <Avatar name={m!.name} color={m!.avatarColor} size={22} />
                      <span className="tiny strong">{m!.name.split(' ').slice(0, 2).join(' ')}</span>
                    </div>
                  ))}
                  {members.length > 5 && <Chip size="sm">+{members.length - 5}</Chip>}
                </div>

                {team.note && (
                  <p className="sub mt-16" style={{ fontSize: 12, lineHeight: 1.55 }}>
                    {team.note}
                  </p>
                )}
              </Card>
            );
          })}
          {!db.teams.length && (
            <Card style={{ gridColumn: '1 / -1' }}>
              <EmptyState icon={<UsersRound size={24} />} title="Nenhum time criado" description="Times fechados agilizam escalar a mesma equipe em bloco." />
            </Card>
          )}
        </div>
      ) : (
        <div className="grid c2 mt-20">
          {TAG_GROUPS.map((g) => {
            const tags = db.tags.filter((t) => t.group === g.id);
            return (
              <Card key={g.id} pad>
                <SectionTitle title={g.label} sub={g.hint} />
                <div className="col gap-6">
                  {tags.map((t) => {
                    const count = db.volunteers.filter((v) => v.tagIds.includes(t.id)).length;
                    return (
                      <div key={t.id} className="row between" style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '8px 12px' }}>
                        <div className="row gap-8">
                          <span style={{ width: 10, height: 10, borderRadius: 4, background: t.color }} />
                          <span className="strong" style={{ fontSize: 12.5 }}>
                            {t.name}
                          </span>
                          <span className="tiny" style={{ fontWeight: 500 }}>
                            {count} {count === 1 ? 'pessoa' : 'pessoas'}
                          </span>
                        </div>
                        {isManager && (
                          <div className="row gap-2">
                            <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => setTagDraft(t)} aria-label="Editar">
                              <Pencil size={12} />
                            </button>
                            <button className="icon-btn" style={{ width: 26, height: 26, color: 'var(--danger)' }} onClick={() => deleteTag(t.id)} aria-label="Excluir">
                              <Trash2 size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {!tags.length && <span className="tiny">Nenhuma tag neste grupo.</span>}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* modal time */}
      <Modal
        open={!!teamDraft}
        onClose={() => setTeamDraft(null)}
        title={db.teams.some((t) => t.id === teamDraft?.id) ? 'Editar time' : 'Novo time'}
        subtitle="Times fechados podem ser escalados em bloco."
        wide
        footer={
          <>
            <Btn variant="ghost" onClick={() => setTeamDraft(null)}>
              Cancelar
            </Btn>
            <Btn
              variant="primary"
              disabled={!teamDraft?.name}
              onClick={() => {
                if (teamDraft) saveTeam(teamDraft);
                setTeamDraft(null);
              }}
            >
              Salvar time
            </Btn>
          </>
        }
      >
        {teamDraft && (
          <div className="col gap-14" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="grid c2" style={{ gap: 12 }}>
              <Field label="Nome do time" required>
                <input className="input" value={teamDraft.name} onChange={(e) => setTeamDraft({ ...teamDraft, name: e.target.value })} placeholder="Banda A" />
              </Field>
              <Field label="Ministério">
                <select className="select" value={teamDraft.departmentId} onChange={(e) => setTeamDraft({ ...teamDraft, departmentId: e.target.value })}>
                  {db.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Integrantes" hint="Clique para adicionar ou remover">
              <div className="col gap-6" style={{ maxHeight: 300, overflowY: 'auto' }}>
                {active.map((v) => {
                  const on = teamDraft.memberIds.includes(v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() =>
                        setTeamDraft({
                          ...teamDraft,
                          memberIds: on ? teamDraft.memberIds.filter((x) => x !== v.id) : [...teamDraft.memberIds, v.id],
                        })
                      }
                      className="row between"
                      style={{
                        border: `1px solid ${on ? 'var(--primary)' : 'var(--line)'}`,
                        background: on ? 'var(--primary-050)' : 'var(--surface)',
                        borderRadius: 12,
                        padding: '7px 10px',
                        textAlign: 'left',
                      }}
                    >
                      <div className="row gap-8">
                        <Avatar name={v.name} color={v.avatarColor} size={26} />
                        <div>
                          <div className="strong" style={{ fontSize: 12.5 }}>
                            {v.name}
                          </div>
                          <div className="tiny" style={{ fontWeight: 500 }}>
                            {v.roles.map((r) => look.role(r.roleId)?.name).slice(0, 2).join(' · ')}
                          </div>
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
              </div>
            </Field>
            <Field label="Observação">
              <input className="input" value={teamDraft.note} onChange={(e) => setTeamDraft({ ...teamDraft, note: e.target.value })} placeholder="Escala fixa dos domingos à noite" />
            </Field>
          </div>
        )}
      </Modal>

      {/* modal tag */}
      <Modal
        open={!!tagDraft}
        onClose={() => setTagDraft(null)}
        title={db.tags.some((t) => t.id === tagDraft?.id) ? 'Editar tag' : 'Nova tag'}
        footer={
          <>
            <Btn variant="ghost" onClick={() => setTagDraft(null)}>
              Cancelar
            </Btn>
            <Btn
              variant="primary"
              disabled={!tagDraft?.name}
              onClick={() => {
                if (tagDraft) saveTag(tagDraft);
                setTagDraft(null);
              }}
            >
              Salvar tag
            </Btn>
          </>
        }
      >
        {tagDraft && (
          <div className="col gap-14" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field label="Nome" required>
              <input className="input" value={tagDraft.name} onChange={(e) => setTagDraft({ ...tagDraft, name: e.target.value })} placeholder="Somente manhã" />
            </Field>
            <Field label="Grupo">
              <select className="select" value={tagDraft.group} onChange={(e) => setTagDraft({ ...tagDraft, group: e.target.value as Tag['group'] })}>
                {TAG_GROUPS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Cor">
              <div className="row gap-8 wrap">
                {['#0A4E50', '#349194', '#4F8C88', '#51181E', '#8C4A50', '#A98F5F', '#6C2027', '#2A6F74'].map((c) => (
                  <button
                    key={c}
                    onClick={() => setTagDraft({ ...tagDraft, color: c })}
                    style={{ width: 30, height: 30, borderRadius: 9, background: c, border: tagDraft.color === c ? '2.5px solid var(--ink)' : '2.5px solid transparent' }}
                    aria-label={c}
                  />
                ))}
              </div>
            </Field>
            <div className="row gap-6">
              <Chip size="sm" style={{ background: tagDraft.color + '18', color: tagDraft.color }}>
                <TagIcon size={11} /> {tagDraft.name || 'prévia da tag'}
              </Chip>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};
