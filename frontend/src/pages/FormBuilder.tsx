import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  Eye,
  GripVertical,
  Link2,
  Plus,
  QrCode,
  Settings2,
  Trash2,
  Wand2,
} from 'lucide-react';
import QRCodeLib from 'qrcode';
import { useApp } from '../lib/store';
import { Btn, Card, Chip, Field, Modal, PageHead, SectionTitle, Switch } from '../components/ui';
import { relativeTime, uid } from '../lib/utils';
import { FieldType, FormField } from '../lib/types';

const TYPE_LABEL: Record<FieldType, string> = {
  text: 'Texto curto',
  email: 'E-mail',
  phone: 'Telefone',
  select: 'Múltipla escolha',
  textarea: 'Texto longo',
  checkbox: 'Checkbox',
  date: 'Data',
  number: 'Número',
};

export const FormBuilder: React.FC = () => {
  const { db, saveForm, addFormField, updateFormField, removeFormField, setAvailability, notify } = useApp();
  const form = db.form;
  const [fieldOpen, setFieldOpen] = useState(false);
  const [editing, setEditing] = useState<FormField | null>(null);
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const [optionsText, setOptionsText] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState(form);

  const publicUrl = `${window.location.origin}${import.meta.env.BASE_URL}cadastro`;

  useEffect(() => {
    QRCodeLib.toDataURL(publicUrl, { width: 300, margin: 1, color: { dark: '#042120', light: '#FFFFFF' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, [publicUrl]);

  useEffect(() => {
    setDraft(form);
  }, [form]);

  const openNew = () => {
    setEditing({ id: uid('f'), label: '', type: 'text', required: false, help: '' });
    setOptionsText('');
    setFieldOpen(true);
  };

  const openEdit = (f: FormField) => {
    setEditing(f);
    setOptionsText((f.options || []).join(', '));
    setFieldOpen(true);
  };

  const saveField = () => {
    if (!editing) return;
    const payload: FormField = {
      ...editing,
      options: editing.type === 'select' ? optionsText.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
    };
    if (form.fields.some((f) => f.id === payload.id)) updateFormField(payload.id, payload);
    else addFormField(payload);
    setFieldOpen(false);
  };

  const move = (index: number, dir: -1 | 1) => {
    const next = [...form.fields];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    saveForm({ ...form, fields: next });
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
    } catch {
      /* ignora */
    }
    setCopied(true);
    notify('Link copiado para a área de transferência', 'success');
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <>
      <PageHead
        eyebrow="Pessoas"
        title="Formulário de cadastro"
        subtitle="Um link com a identidade da igreja para receber novos voluntários e alimentar a triagem."
      >
        <Btn variant="outline" icon={<Settings2 size={15} />} onClick={() => setSettingsOpen(true)}>
          Aparência
        </Btn>
        <Btn variant="outline" icon={<ExternalLink size={15} />} onClick={() => window.open(`${import.meta.env.BASE_URL}cadastro`, '_blank')}>
          Visualizar
        </Btn>
        <Btn variant="primary" icon={<Plus size={16} />} onClick={openNew}>
          Novo campo
        </Btn>
      </PageHead>

      <div className="grid side-l">
        {/* Preview */}
        <div className="col gap-16">
          <Card pad style={{ background: 'var(--grad-mesh), var(--surface)' }}>
            <SectionTitle
              title="Link público"
              action={<Switch on={form.published} onChange={(v) => { saveForm({ ...form, published: v }); notify(v ? 'Formulário publicado' : 'Formulário pausado', 'success'); }} label={form.published ? 'Publicado' : 'Pausado'} />}
            />
            <div className="row gap-8 wrap">
              <div className="input-icon grow" style={{ minWidth: 200 }}>
                <Link2 size={16} />
                <input className="input" readOnly value={publicUrl} onFocus={(e) => e.target.select()} />
              </div>
              <Btn variant={copied ? 'soft' : 'primary'} icon={copied ? <Check size={15} /> : <Copy size={15} />} onClick={copyLink}>
                {copied ? 'Copiado' : 'Copiar link'}
              </Btn>
            </div>
            <div className="row gap-16 mt-16 wrap">
              {qr && (
                <div style={{ background: 'var(--surface)', padding: 8, borderRadius: 14, border: '1px solid var(--line)' }}>
                  <img src={qr} alt="QR Code do formulário" width={92} height={92} />
                </div>
              )}
              <div className="grow" style={{ minWidth: 180 }}>
                <div className="strong" style={{ fontSize: 12.5 }}>
                  Divulgue no telão, nas redes e no cartão
                </div>
                <p className="sub" style={{ fontSize: 12, marginTop: 4, lineHeight: 1.55 }}>
                  Quem preenche cai na fila de triagem — nada entra direto na escala.
                </p>
                <div className="row gap-6 mt-8">
                  <Chip size="sm" tone="lilac">{form.submissions.length} respostas</Chip>
                  <Chip size="sm" tone="mint">LGPD automático</Chip>
                </div>
              </div>
            </div>
          </Card>

          <Card pad>
            <SectionTitle title="Prévia do formulário" sub="Como o voluntário vê no celular" action={<Chip size="sm" tone="lilac"><Eye size={12} /> preview</Chip>} />
            <div style={{ background: 'var(--surface-2)', borderRadius: 22, padding: 18 }}>
              <div style={{ background: 'var(--surface)', borderRadius: 18, padding: 22, border: '1px solid var(--line)' }}>
                <Chip size="sm" tone="primary">
                  <Wand2 size={11} /> Quero servir
                </Chip>
                <h2 style={{ fontSize: 21, marginTop: 12 }}>{form.title}</h2>
                <p className="sub" style={{ fontSize: 12.5, marginTop: 6 }}>{form.subtitle}</p>
                <div className="col gap-12 mt-16">
                  {form.fields.slice(0, 6).map((f) => (
                    <div className="field" key={f.id}>
                      <label style={{ fontSize: 11.5 }}>
                        {f.label} {f.required && <span style={{ color: 'var(--danger)' }}>*</span>}
                      </label>
                      {f.type === 'select' ? (
                        <div className="input" style={{ color: 'var(--muted-2)', fontSize: 12 }}>
                          Selecione...
                        </div>
                      ) : f.type === 'textarea' ? (
                        <div className="textarea" style={{ minHeight: 56 }} />
                      ) : f.type === 'checkbox' ? (
                        <div className="row gap-6" style={{ fontSize: 11 }}>
                          <span style={{ width: 16, height: 16, borderRadius: 4, border: '1.5px solid var(--line-strong)' }} />
                          <span className="muted">Li e aceito os termos</span>
                        </div>
                      ) : (
                        <div className="input" style={{ height: 38, minHeight: 38 }} />
                      )}
                    </div>
                  ))}
                  {form.fields.length > 6 && (
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      + {form.fields.length - 6} campos
                    </div>
                  )}
                </div>
                <div className="btn btn-primary btn-block mt-16" style={{ pointerEvents: 'none' }}>
                  Enviar meu cadastro
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Editor */}
        <div className="col gap-16">
          <Card pad>
            <SectionTitle title="Campos do formulário" sub={`${form.fields.length} campos · arraste para reordenar`} action={<Chip size="sm">{form.fields.filter((f) => f.required).length} obrigatórios</Chip>} />
            <div className="col gap-6">
              {form.fields.map((f, i) => (
                <div
                  key={f.id}
                  className="row gap-8"
                  style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '9px 10px', background: 'var(--surface)' }}
                >
                  <GripVertical size={14} style={{ color: 'var(--muted-2)' }} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="row gap-6">
                      <span className="strong truncate" style={{ fontSize: 12.5 }}>
                        {f.label || 'Campo sem título'}
                      </span>
                      {f.required && <span style={{ color: 'var(--danger)', fontSize: 11 }}>*</span>}
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {TYPE_LABEL[f.type]}
                      {f.options?.length ? ` · ${f.options.length} opções` : ''}
                    </div>
                  </div>
                  <div className="row gap-2">
                    <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => move(i, -1)} aria-label="Subir">
                      <ArrowUp size={12} />
                    </button>
                    <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => move(i, 1)} aria-label="Descer">
                      <ArrowDown size={12} />
                    </button>
                    <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => openEdit(f)} aria-label="Editar">
                      <Settings2 size={12} />
                    </button>
                    <button className="icon-btn" style={{ width: 26, height: 26, color: 'var(--danger)' }} onClick={() => removeFormField(f.id)} aria-label="Excluir">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <Btn variant="soft" block className="mt-12" icon={<Plus size={15} />} onClick={openNew}>
              Adicionar campo
            </Btn>
          </Card>

          <Card pad>
            <SectionTitle title="Respostas recentes" sub="Últimos cadastros recebidos" action={<Chip size="sm" tone="mint">{form.submissions.length}</Chip>} />
            <div className="col gap-8">
              {form.submissions.slice(0, 5).map((s) => {
                const v = db.volunteers.find((x) => x.id === s.volunteerId);
                return (
                  <div className="row between" key={s.id} style={{ fontSize: 12 }}>
                    <div>
                      <div className="strong">{v?.name || s.answers.f_name}</div>
                      <div className="tiny" style={{ fontWeight: 500 }}>
                        {s.answers.f_dep} · {relativeTime(s.submittedAt)}
                      </div>
                    </div>
                    <Chip size="sm" tone={v?.status === 'pending' ? 'gold' : 'mint'}>
                      {v?.status === 'pending' ? 'aguardando' : 'aprovado'}
                    </Chip>
                  </div>
                );
              })}
              {!form.submissions.length && <span className="tiny">Nenhuma resposta ainda.</span>}
            </div>
          </Card>

          <Card pad style={{ background: 'var(--surface-2)' }}>
            <div className="row gap-8 strong" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
              <QrCode size={15} /> Dica de divulgação
            </div>
            <p className="sub mt-8" style={{ fontSize: 12, lineHeight: 1.55 }}>
              Coloque o QR Code no telão antes do culto e no cartão de boas-vindas. Em média, igrejas que divulgam no
              telão recebem 3x mais cadastros.
            </p>
          </Card>
        </div>
      </div>

      {/* Modal campo */}
      <Modal
        open={fieldOpen}
        onClose={() => setFieldOpen(false)}
        title={editing && form.fields.some((f) => f.id === editing.id) ? 'Editar campo' : 'Novo campo'}
        footer={
          <>
            <Btn variant="ghost" onClick={() => setFieldOpen(false)}>
              Cancelar
            </Btn>
            <Btn variant="primary" disabled={!editing?.label} onClick={saveField}>
              Salvar campo
            </Btn>
          </>
        }
      >
        {editing && (
          <div className="col gap-14" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field label="Pergunta" required>
              <input className="input" value={editing.label} onChange={(e) => setEditing({ ...editing, label: e.target.value })} placeholder="Ex.: Você é membro batizado?" />
            </Field>
            <div className="grid c2" style={{ gap: 12 }}>
              <Field label="Tipo">
                <select className="select" value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value as FieldType })}>
                  {Object.entries(TYPE_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Obrigatório">
                <div style={{ paddingTop: 9 }}>
                  <Switch on={editing.required} onChange={(v) => setEditing({ ...editing, required: v })} label="Resposta obrigatória" />
                </div>
              </Field>
            </div>
            {editing.type === 'select' && (
              <Field label="Opções" hint="Separe por vírgula">
                <input className="input" value={optionsText} onChange={(e) => setOptionsText(e.target.value)} placeholder="Sim, sou membro, Ainda não, Não" />
              </Field>
            )}
            <Field label="Texto de ajuda" hint="Aparece abaixo da pergunta">
              <input className="input" value={editing.help || ''} onChange={(e) => setEditing({ ...editing, help: e.target.value })} />
            </Field>
          </div>
        )}
      </Modal>

      {/* Modal aparência */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Aparência do formulário"
        subtitle="Textos e cor principal da página pública."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setSettingsOpen(false)}>
              Cancelar
            </Btn>
            <Btn
              variant="primary"
              onClick={() => {
                saveForm(draft);
                setSettingsOpen(false);
              }}
            >
              Salvar
            </Btn>
          </>
        }
      >
        <div className="col gap-14" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Título">
            <input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </Field>
          <Field label="Subtítulo">
            <input className="input" value={draft.subtitle} onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })} />
          </Field>
          <Field label="Descrição">
            <textarea className="textarea" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          </Field>
          <Field label="Mensagem de boas-vindas após envio">
            <textarea className="textarea" value={draft.welcomeMessage} onChange={(e) => setDraft({ ...draft, welcomeMessage: e.target.value })} />
          </Field>
          <Field label="Cor de destaque">
            <div className="row gap-8">
              {['#0A4E50', '#349194', '#4F8C88', '#51181E', '#A98F5F'].map((c) => (
                <button
                  key={c}
                  onClick={() => setDraft({ ...draft, accent: c })}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    background: c,
                    border: draft.accent === c ? '2.5px solid var(--ink)' : '2.5px solid transparent',
                  }}
                  aria-label={c}
                />
              ))}
            </div>
          </Field>
        </div>
      </Modal>
    </>
  );
};
