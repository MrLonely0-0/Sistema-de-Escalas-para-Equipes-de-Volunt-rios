import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Download, KeyRound, Mail, MessageCircle, Plus, Search, SlidersHorizontal, Star, UserPlus, Users } from 'lucide-react';
import { useApp, useLookups } from '../lib/store';
import { openWhatsApp } from '../lib/whatsapp';
import { loadOf } from '../lib/scheduler';
import { Avatar, Btn, Card, Chip, EmptyState, Field, Modal, PageHead, StatusBadge } from '../components/ui';
import { colorFor, downloadFile, monthKey, todayISO, toCSV, todayISO as today } from '../lib/utils';
import { Volunteer } from '../lib/types';

export const Volunteers: React.FC = () => {
  const { db, role, update, notify, createVolunteer } = useApp();
  const look = useLookups();
  const nav = useNavigate();
  const isManager = role === 'admin' || role === 'leader';

  const [query, setQuery] = useState('');
  const [dep, setDep] = useState('all');
  const [status, setStatus] = useState('active');
  const [tag, setTag] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [credentials, setCredentials] = useState<null | { name: string; email: string; phone: string; password: string }>(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', birthDate: '', departmentId: db.departments[0]?.id ?? '', roleId: '', tagIds: [] as string[] });

  const load = loadOf(db, monthKey(todayISO()));

  const filtered = useMemo(
    () =>
      db.volunteers
        .filter((v) => (status === 'all' ? true : v.status === status))
        .filter((v) => dep === 'all' || v.departmentIds.includes(dep))
        .filter((v) => !tag || v.tagIds.includes(tag))
        .filter((v) => v.name.toLowerCase().includes(query.toLowerCase()) || v.email.toLowerCase().includes(query.toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [db.volunteers, status, dep, tag, query],
  );

  const exportCSV = () => {
    const rows: (string | number)[][] = [['Nome', 'E-mail', 'Telefone', 'Ministério', 'Funções', 'Status', 'Pontos', 'Check-ins', 'Faltas']];
    filtered.forEach((v) => {
      rows.push([
        v.name,
        v.email,
        v.phone,
        v.departmentIds.map((d) => look.dep(d)?.name).join(' / '),
        v.roles.map((r) => look.role(r.roleId)?.name).join(' / '),
        v.status,
        v.points,
        v.checkIns,
        v.absences,
      ]);
    });
    downloadFile('voluntarios.csv', toCSV(rows));
    notify('Lista exportada em CSV');
  };

  const addVolunteer = () => {
    const v: Volunteer = {
      id: `vol_${Math.random().toString(36).slice(2, 8)}`,
      name: form.name,
      email: form.email,
      phone: form.phone,
      birthDate: form.birthDate,
      city: 'Recife',
      avatarColor: colorFor(form.name),
      status: 'active',
      departmentIds: [form.departmentId],
      roles: form.roleId ? [{ roleId: form.roleId, level: 3 }] : [],
      tagIds: form.tagIds,
      teamIds: [],
      baptized: true,
      memberSince: today().slice(0, 8) + '01',
      cellGroup: '',
      instruments: [],
      notes: '',
      joinedAt: todayISO(),
      lgpdAcceptedAt: new Date().toISOString(),
      termAcceptedAt: new Date().toISOString(),
      points: 0,
      medals: [],
      moodHistory: [],
      checkIns: 0,
      absences: 0,
      swapsCovered: 0,
    };
    const res = createVolunteer(v);
    setAddOpen(false);
    setCredentials({ name: v.name, email: res.email, phone: v.phone, password: res.tempPassword });
    notify('Voluntário cadastrado com acesso liberado', 'success');
    setForm({ name: '', email: '', phone: '', birthDate: '', departmentId: db.departments[0]?.id ?? '', roleId: '', tagIds: [] });
  };

  const rolesForDep = db.roles.filter((r) => r.departmentId === form.departmentId);
  const pendingCount = db.volunteers.filter((v) => v.status === 'pending').length;

  return (
    <>
      <PageHead eyebrow="Pessoas" title="Voluntários" subtitle="O banco de talentos da igreja: aptidões, tags, disponibilidade e histórico de serviço.">
        <Btn variant="outline" icon={<Download size={15} />} onClick={exportCSV}>
          Exportar
        </Btn>
        {isManager && (
          <Btn variant="primary" icon={<UserPlus size={16} />} onClick={() => setAddOpen(true)}>
            Adicionar voluntário
          </Btn>
        )}
      </PageHead>

      <Card pad-sm style={{ marginBottom: 16 }}>
        <div className="row between wrap gap-12">
          <div className="input-icon" style={{ maxWidth: 300, flex: 1 }}>
            <Search size={16} />
            <input className="input" placeholder="Buscar por nome ou e-mail..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="row gap-8 wrap">
            <select className="select" style={{ width: 170, minHeight: 36, height: 36 }} value={dep} onChange={(e) => setDep(e.target.value)}>
              <option value="all">Todos os ministérios</option>
              {db.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select className="select" style={{ width: 140, minHeight: 36, height: 36 }} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="active">Ativos</option>
              <option value="pending">Aguardando</option>
              <option value="inactive">Inativos</option>
              <option value="all">Todos</option>
            </select>
            <span className="chip lg" style={{ background: 'var(--surface)' }}>
              <SlidersHorizontal size={13} /> {filtered.length} pessoas
            </span>
          </div>
        </div>
        <div className="row wrap gap-6 mt-12">
          <button onClick={() => setTag(null)} className={`chip ${!tag ? 'primary' : 'outline'}`} style={{ cursor: 'pointer' }}>
            Todas as tags
          </button>
          {db.tags.slice(0, 8).map((t) => (
            <button
              key={t.id}
              onClick={() => setTag(tag === t.id ? null : t.id)}
              className="chip"
              style={{
                cursor: 'pointer',
                background: tag === t.id ? t.color : t.color + '16',
                color: tag === t.id ? '#fff' : t.color,
              }}
            >
              {t.name}
            </button>
          ))}
        </div>
      </Card>

      {pendingCount > 0 && (
        <Card pad-sm style={{ background: 'var(--warning-bg)', border: '1px solid #F4E4B8', marginBottom: 16 }}>
          <div className="row between wrap gap-12">
            <div className="row gap-8" style={{ color: 'var(--gold-ink)', fontSize: 12.5, fontWeight: 600 }}>
              <Users size={15} /> {pendingCount} cadastros aguardam triagem e ainda não entram na escala.
            </div>
            <Btn size="sm" variant="outline" onClick={() => nav('/app/triagem')}>
              Ir para triagem
            </Btn>
          </div>
        </Card>
      )}

      <Card>
        {filtered.length === 0 ? (
          <EmptyState icon={<Users size={24} />} title="Nenhum voluntário encontrado" description="Ajuste os filtros ou cadastre uma nova pessoa." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Voluntário</th>
                  <th>Ministério</th>
                  <th>Funções</th>
                  <th>Tags</th>
                  <th style={{ textAlign: 'center' }}>Escalas no mês</th>
                  <th style={{ textAlign: 'right' }}>Pontos</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((v) => {
                  const vLoad = load[v.id] || 0;
                  return (
                    <tr key={v.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/app/voluntarios/${v.id}`)}>
                      <td>
                        <div className="row gap-10">
                          <Avatar name={v.name} color={v.avatarColor} size={34} status={v.status === 'active'} />
                          <div>
                            <div className="strong" style={{ fontSize: 13 }}>
                              {v.name}
                            </div>
                            <div className="tiny" style={{ fontWeight: 500 }}>
                              {v.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="row gap-4 wrap">
                          {v.departmentIds.slice(0, 2).map((d) => (
                            <span key={d} className="chip sm" style={{ background: look.dep(d)?.color + '16', color: look.dep(d)?.color }}>
                              {look.dep(d)?.name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <div className="tiny" style={{ fontWeight: 600, color: 'var(--ink-2)' }}>
                          {v.roles.map((r) => look.role(r.roleId)?.name).filter(Boolean).slice(0, 2).join(' · ')}
                        </div>
                      </td>
                      <td>
                        <div className="row gap-4 wrap" style={{ maxWidth: 180 }}>
                          {v.tagIds.slice(0, 2).map((id) => {
                            const t = look.tag(id);
                            return t ? (
                              <span key={id} className="chip sm" style={{ background: t.color + '18', color: t.color }}>
                                {t.name}
                              </span>
                            ) : null;
                          })}
                          {v.tagIds.length > 2 && <span className="tiny">+{v.tagIds.length - 2}</span>}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span
                          className="chip sm"
                          style={{
                            background: vLoad >= 5 ? 'var(--rose)' : vLoad >= 3 ? 'var(--gold)' : 'var(--surface-3)',
                            color: vLoad >= 5 ? 'var(--rose-ink)' : vLoad >= 3 ? 'var(--gold-ink)' : 'var(--ink-2)',
                          }}
                        >
                          {vLoad}x
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span className="row gap-4 end" style={{ justifyContent: 'flex-end', fontWeight: 700 }}>
                          <Star size={12} style={{ color: 'var(--gold-ink)' }} /> {v.points}
                        </span>
                      </td>
                      <td>
                        <StatusBadge status={v.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Adicionar voluntário"
        subtitle="Cadastro manual pela liderança. A pessoa entra direto como ativa."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setAddOpen(false)}>
              Cancelar
            </Btn>
            <Btn variant="primary" icon={<Plus size={15} />} disabled={!form.name || !form.email} onClick={addVolunteer}>
              Cadastrar
            </Btn>
          </>
        }
      >
        <div className="col gap-14" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Nome completo" required>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <div className="grid c2" style={{ gap: 12 }}>
            <Field label="E-mail" required>
              <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="WhatsApp">
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="(81) 9..." />
            </Field>
            <Field label="Nascimento">
              <input className="input" type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
            </Field>
            <Field label="Ministério">
              <select className="select" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value, roleId: '' })}>
                {db.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Função principal">
            <select className="select" value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })}>
              <option value="">Selecione...</option>
              {rolesForDep.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tags">
            <div className="row wrap gap-6">
              {db.tags.map((t) => {
                const on = form.tagIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setForm({ ...form, tagIds: on ? form.tagIds.filter((x) => x !== t.id) : [...form.tagIds, t.id] })}
                    className="chip"
                    style={{ cursor: 'pointer', background: on ? t.color : t.color + '14', color: on ? '#fff' : t.color }}
                  >
                    {t.name}
                  </button>
                );
              })}
            </div>
          </Field>
          <div className="row gap-8 tiny" style={{ fontWeight: 500 }}>
            <Mail size={13} /> Um convite com o termo de voluntariado será enviado por e-mail.
          </div>
        </div>
      </Modal>

      <Modal
        open={!!credentials}
        onClose={() => setCredentials(null)}
        title="Acesso criado"
        subtitle="Envie o e-mail e a senha temporária para a pessoa entrar no app."
      >
        {credentials && (
          <div className="col gap-12" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                display: 'flex',
                gap: 8,
                alignItems: 'flex-start',
                background: 'var(--success-bg)',
                color: 'var(--success)',
                padding: '10px 12px',
                borderRadius: 12,
                fontSize: 12.5,
                lineHeight: 1.55,
              }}
            >
              <Check size={16} />
              <span>
                <strong>{credentials.name}</strong> já pode fazer login. No primeiro acesso, peça para trocar a senha em
                Configurações → Minha conta.
              </span>
            </div>
            <div className="grid c2" style={{ gap: 12 }}>
              <Field label="E-mail de acesso">
                <input className="input" readOnly value={credentials.email} onFocus={(e) => e.currentTarget.select()} />
              </Field>
              <Field label="Senha temporária">
                <input className="input" readOnly value={credentials.password} onFocus={(e) => e.currentTarget.select()} />
              </Field>
            </div>
            <div className="row gap-8 wrap">
              <Btn
                variant="outline"
                icon={<MessageCircle size={15} />}
                onClick={() =>
                  openWhatsApp(
                    credentials.phone,
                    `Olá, ${credentials.name.split(' ')[0]}! Seu acesso ao app da MEPB está pronto.\n\nE-mail: ${credentials.email}\nSenha temporária: ${credentials.password}\n\nEntre em ${window.location.origin} e troque a senha em Configurações → Minha conta.`,
                  )
                }
                disabled={!credentials.phone}
              >
                Enviar no WhatsApp
              </Btn>
              <Btn
                variant="primary"
                icon={<KeyRound size={15} />}
                onClick={() => {
                  navigator.clipboard?.writeText(`E-mail: ${credentials.email} | Senha: ${credentials.password}`);
                  notify('Credenciais copiadas', 'success');
                }}
              >
                Copiar credenciais
              </Btn>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};
