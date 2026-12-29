import React, { useState } from 'react';
import { Copy, Layers, Pencil, Plus, Sparkles, Trash2, Users, Wand2 } from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { Btn, Card, Chip, Field, Modal, PageHead, SectionTitle } from '../components/ui';
import { formatTime, uid, WEEKDAYS } from '../lib/utils';
import { EventTemplate } from '../lib/types';

const emptyTpl = (): EventTemplate => ({
  id: uid('tpl'),
  name: '',
  departmentIds: [],
  slots: [],
  startTime: '19:00',
  endTime: '21:00',
  weekday: 0,
  recurrence: '',
  notes: '',
});

export const Templates: React.FC = () => {
  const { db, saveTemplate, deleteTemplate, notify } = useApp();
  const look = useLookups();
  const [editing, setEditing] = useState<EventTemplate | null>(null);

  const blank = emptyTpl();

  const duplicate = (tpl: EventTemplate) => {
    saveTemplate({ ...tpl, id: uid('tpl'), name: `${tpl.name} (cópia)` });
  };

  const totalSlots = (t: EventTemplate) => t.slots.reduce((a, s) => a + s.quantity, 0);

  return (
    <>
      <PageHead
        eyebrow="Estrutura"
        title="Templates de culto"
        subtitle="Os moldes reutilizáveis que definem a demanda de pessoal de cada tipo de encontro."
      >
        <Btn variant="primary" icon={<Plus size={16} />} onClick={() => setEditing(blank)}>
          Novo template
        </Btn>
      </PageHead>

      <div className="grid c2">
        {db.templates.map((tpl) => {
          const byDep = db.departments
            .map((d) => ({ dep: d, slots: tpl.slots.filter((s) => look.role(s.roleId)?.departmentId === d.id) }))
            .filter((g) => g.slots.length);
          return (
            <Card key={tpl.id} pad className="card-hover">
              <div className="row between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="row gap-8 wrap">
                    <h3 className="h3">{tpl.name}</h3>
                    {tpl.weekday === null ? <Chip tone="peach" size="sm">especial</Chip> : <Chip tone="lilac" size="sm">{WEEKDAYS[tpl.weekday ?? 0]}</Chip>}
                  </div>
                  <div className="tiny mt-4" style={{ fontWeight: 500 }}>
                    {formatTime(tpl.startTime)} às {formatTime(tpl.endTime)} · {totalSlots(tpl)} vagas · {byDep.length} ministérios
                  </div>
                </div>
                <div className="row gap-4">
                  <button className="icon-btn" style={{ width: 32, height: 32 }} title="Duplicar" onClick={() => duplicate(tpl)}>
                    <Copy size={14} />
                  </button>
                  <button className="icon-btn" style={{ width: 32, height: 32 }} title="Editar" onClick={() => setEditing(tpl)}>
                    <Pencil size={14} />
                  </button>
                  <button
                    className="icon-btn"
                    style={{ width: 32, height: 32, color: 'var(--danger)' }}
                    title="Excluir"
                    onClick={() => {
                      deleteTemplate(tpl.id);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="mt-16 col gap-10">
                {byDep.map(({ dep, slots }) => (
                  <div key={dep.id}>
                    <div className="row gap-6 mb-8">
                      <span style={{ width: 7, height: 7, borderRadius: 8, background: dep.color }} />
                      <span className="tiny strong" style={{ color: 'var(--ink-2)' }}>
                        {dep.name}
                      </span>
                      <span className="tiny" style={{ fontWeight: 500 }}>
                        {slots.reduce((a, s) => a + s.quantity, 0)} pessoas
                      </span>
                    </div>
                    <div className="row wrap gap-6">
                      {slots.map((s) => (
                        <Chip key={s.roleId} size="sm" style={{ background: dep.color + '12', color: dep.color }}>
                          {look.role(s.roleId)?.name}
                          {s.quantity > 1 && <strong>×{s.quantity}</strong>}
                        </Chip>
                      ))}
                    </div>
                  </div>
                ))}
                {!tpl.slots.length && (
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    Nenhuma função definida ainda.
                  </div>
                )}
              </div>

              {tpl.notes && (
                <p className="sub mt-16" style={{ fontSize: 12, lineHeight: 1.55 }}>
                  {tpl.notes}
                </p>
              )}
            </Card>
          );
        })}
      </div>

      <Card pad className="mt-20" style={{ background: 'var(--grad-mesh), var(--surface)' }}>
        <div className="row between wrap gap-16">
          <div className="row gap-12">
            <span className="stat-icon" style={{ background: 'var(--primary-050)', color: 'var(--primary)', marginBottom: 0 }}>
              <Wand2 size={18} />
            </span>
            <div>
              <div className="strong" style={{ fontSize: 13.5 }}>
                Templates alimentam a escala automática
              </div>
              <div className="tiny" style={{ fontWeight: 500 }}>
                Cada evento criado a partir de um template já nasce com as vagas certas.
              </div>
            </div>
          </div>
          <Btn variant="soft" icon={<Sparkles size={15} />} onClick={() => (window.location.assign(`${import.meta.env.BASE_URL}app/escalas`))}>
            Ir para escalas
          </Btn>
        </div>
      </Card>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.name ? 'Editar template' : 'Novo template'}
        subtitle="Defina recorrência, horário e as vagas por função."
        wide
        footer={
          <>
            <Btn variant="ghost" onClick={() => setEditing(null)}>Cancelar</Btn>
            <Btn
              variant="primary"
              disabled={!editing?.name}
              onClick={() => {
                if (!editing) return;
                saveTemplate({
                  ...editing,
                  recurrence: editing.weekday === null ? 'Eventos especiais' : `${WEEKDAYS[editing.weekday ?? 0]}s · ${formatTime(editing.startTime)}`,
                });
                setEditing(null);
              }}
            >
              Salvar template
            </Btn>
          </>
        }
      >
        {editing && (
          <div className="col gap-14" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field label="Nome do template" required>
              <input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Culto de Domingo — Noite" />
            </Field>
            <div className="grid c3" style={{ gap: 12 }}>
              <Field label="Dia da semana">
                <select
                  className="select"
                  value={editing.weekday === null ? 'special' : String(editing.weekday)}
                  onChange={(e) => setEditing({ ...editing, weekday: e.target.value === 'special' ? null : Number(e.target.value) })}
                >
                  {WEEKDAYS.map((w, i) => (
                    <option key={w} value={i}>
                      {w}
                    </option>
                  ))}
                  <option value="special">Evento especial</option>
                </select>
              </Field>
              <Field label="Início">
                <input className="input" type="time" value={editing.startTime} onChange={(e) => setEditing({ ...editing, startTime: e.target.value })} />
              </Field>
              <Field label="Término">
                <input className="input" type="time" value={editing.endTime} onChange={(e) => setEditing({ ...editing, endTime: e.target.value })} />
              </Field>
            </div>

            <div>
              <div className="row between mb-8">
                <span className="strong" style={{ fontSize: 12.5 }}>
                  Vagas por função
                </span>
                <Chip size="sm" tone="lilac">
                  {totalSlots(editing)} vagas
                </Chip>
              </div>
              <div className="col gap-12" style={{ maxHeight: 300, overflowY: 'auto', paddingRight: 4 }}>
                {db.departments.map((dep) => {
                  const roles = db.roles.filter((r) => r.departmentId === dep.id);
                  return (
                    <div key={dep.id}>
                      <div className="row gap-6 mb-8">
                        <span style={{ width: 7, height: 7, borderRadius: 8, background: dep.color }} />
                        <span className="tiny strong">{dep.name}</span>
                      </div>
                      <div className="row wrap gap-6">
                        {roles.map((r) => {
                          const slot = editing.slots.find((s) => s.roleId === r.id);
                          const q = slot?.quantity || 0;
                          return (
                            <div
                              key={r.id}
                              className="row gap-6"
                              style={{
                                border: `1px solid ${q ? 'var(--primary)' : 'var(--line)'}`,
                                background: q ? 'var(--primary-050)' : 'var(--surface)',
                                borderRadius: 999,
                                padding: '3px 4px 3px 10px',
                                fontSize: 11.5,
                                fontWeight: 650,
                                color: q ? 'var(--primary-700)' : 'var(--ink-2)',
                              }}
                            >
                              {r.name}
                              <div className="row gap-4">
                                <button
                                  className="btn btn-ghost btn-xs"
                                  style={{ width: 20, height: 20, padding: 0, borderRadius: '50%', background: 'var(--surface)', minWidth: 20 }}
                                  onClick={() =>
                                    setEditing({
                                      ...editing,
                                      slots: q <= 1 ? editing.slots.filter((s) => s.roleId !== r.id) : editing.slots.map((s) => (s.roleId === r.id ? { ...s, quantity: s.quantity - 1 } : s)),
                                    })
                                  }
                                >
                                  −
                                </button>
                                <span className="mono" style={{ minWidth: 10, textAlign: 'center' }}>
                                  {q}
                                </span>
                                <button
                                  className="btn btn-ghost btn-xs"
                                  style={{ width: 20, height: 20, padding: 0, borderRadius: '50%', background: 'var(--primary)', color: 'var(--on-primary)', minWidth: 20 }}
                                  onClick={() =>
                                    setEditing({
                                      ...editing,
                                      slots: slot ? editing.slots.map((s) => (s.roleId === r.id ? { ...s, quantity: s.quantity + 1 } : s)) : [...editing.slots, { roleId: r.id, quantity: 1 }],
                                    })
                                  }
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <Field label="Observações para a equipe">
              <textarea className="textarea" value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
};
