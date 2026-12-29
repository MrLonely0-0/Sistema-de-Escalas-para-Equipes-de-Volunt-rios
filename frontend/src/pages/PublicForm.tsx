import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, HeartHandshake, ShieldCheck, Sparkles } from 'lucide-react';
import { useApp } from '../lib/store';
import { Btn, Modal } from '../components/ui';

export const PublicForm: React.FC = () => {
  const { db, submitPublicForm } = useApp();
  const form = db.form;
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const [termOpen, setTermOpen] = useState(false);

  const set = (id: string, value: string) => {
    setAnswers((a) => ({ ...a, [id]: value }));
    setErrors((e) => ({ ...e, [id]: '' }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    form.fields.forEach((f) => {
      if (f.required && !answers[f.id]) errs[f.id] = 'Campo obrigatório';
    });
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    submitPublicForm(answers);
    setDone(true);
  };

  if (!form.published) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div className="card pad" style={{ maxWidth: 420, textAlign: 'center' }}>
          <h2 className="h2">Formulário indisponível</h2>
          <p className="sub mt-8">Este formulário está pausado pela liderança. Tente novamente mais tarde.</p>
          <Link to="/" className="btn btn-outline mt-16">
            Voltar ao site
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--grad-hero)' }}>
      <div style={{ maxWidth: 1060, margin: '0 auto', padding: '28px 20px 64px' }}>
        <div className="row between" style={{ marginBottom: 28 }}>
          <Link to="/" className="row gap-8" style={{ fontSize: 13, fontWeight: 650, color: 'var(--ink-2)' }}>
            <ArrowLeft size={16} /> {db.settings.name}
          </Link>
          <span className="chip mint">
            <ShieldCheck size={13} /> Dados protegidos pela LGPD
          </span>
        </div>

        {done ? (
          <div className="card pad" style={{ maxWidth: 560, margin: '40px auto', textAlign: 'center', padding: 44 }}>
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: 22,
                background: 'var(--mint)',
                color: 'var(--mint-ink)',
                display: 'grid',
                placeItems: 'center',
                margin: '0 auto 18px',
              }}
            >
              <Check size={32} strokeWidth={3} />
            </div>
            <h1 className="h1" style={{ fontSize: 26 }}>
              {form.welcomeMessage}
            </h1>
            <p className="sub" style={{ marginTop: 12, fontSize: 14 }}>
              Seu cadastro entrou na fila de triagem. O líder do ministério vai avaliar seu perfil e entrar em contato
              pelo WhatsApp informado.
            </p>
            <div className="row center gap-8 mt-24" style={{ flexWrap: 'wrap' }}>
              <Link to="/" className="btn btn-outline">
                Voltar ao site
              </Link>
              <Link to="/login" className="btn btn-primary">
                Ver o painel da liderança <ArrowRight size={16} />
              </Link>
            </div>
            <div className="card pad-sm mt-24" style={{ background: 'var(--surface-2)', textAlign: 'left' }}>
              <div className="tiny strong" style={{ color: 'var(--ink)' }}>
                Próximos passos
              </div>
              <div className="col gap-8 mt-8">
                {['O líder avalia seu perfil (até 3 dias)', 'Conversa rápida pelo WhatsApp', 'Aprovação para as funções certas', 'Aceite do termo de voluntariado digital'].map((s, i) => (
                  <div className="row gap-8" key={s} style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                    <span className="chip sm primary" style={{ height: 20, padding: '0 7px' }}>
                      {i + 1}
                    </span>
                    {s}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid public-grid">
            <div className="hide-mobile" style={{ position: 'sticky', top: 28 }}>
              <span className="chip primary lg">
                <Sparkles size={14} /> Quero servir
              </span>
              <h1 className="h1" style={{ marginTop: 16, fontSize: 34, lineHeight: 1.12 }}>
                {form.title}
              </h1>
              <p className="sub" style={{ marginTop: 12, fontSize: 14.5, lineHeight: 1.6 }}>
                {form.description}
              </p>
              <div className="col gap-12 mt-24">
                {[
                  ['Sem compromisso', 'Preencha e o líder do ministério entra em contato.'],
                  ['Escolha onde servir', 'Você indica o ministério e as habilidades que tem.'],
                  ['Cuidado de verdade', 'A igreja valoriza seu tempo e seus limites.'],
                ].map(([t, d]) => (
                  <div className="row gap-10" key={t}>
                    <span className="stat-icon" style={{ width: 34, height: 34, marginBottom: 0, background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--primary)', borderRadius: 11 }}>
                      <HeartHandshake size={16} />
                    </span>
                    <div>
                      <div className="strong" style={{ fontSize: 13 }}>
                        {t}
                      </div>
                      <div className="tiny" style={{ fontWeight: 500 }}>
                        {d}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="card pad-sm mt-24" style={{ background: 'rgba(255,255,255,.7)' }}>
                <div className="tiny strong" style={{ color: 'var(--ink)' }}>
                  {db.settings.name}
                </div>
                <div className="tiny" style={{ fontWeight: 500 }}>
                  {db.settings.city} · Voluntariado
                </div>
              </div>
            </div>

            <form className="card pad" onSubmit={submit} style={{ padding: 28 }}>
              <div className="hide-desktop" style={{ marginBottom: 18 }}>
                <h1 className="h2">{form.title}</h1>
                <p className="sub mt-4">{form.subtitle}</p>
              </div>
              <div className="col gap-16">
                {form.fields.map((f) => (
                  <div className="field" key={f.id}>
                    {f.type === 'checkbox' ? (
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={answers[f.id] === 'on'}
                          onChange={(e) => set(f.id, e.target.checked ? 'on' : '')}
                        />
                        <span>
                          {f.label}
                          {f.required && <span style={{ color: 'var(--danger)' }}> *</span>}
                        </span>
                      </label>
                    ) : (
                      <>
                        <label>
                          {f.label}
                          {f.required && <span style={{ color: 'var(--danger)' }}> *</span>}
                        </label>
                        {f.type === 'select' ? (
                          <select className="select" value={answers[f.id] || ''} onChange={(e) => set(f.id, e.target.value)}>
                            <option value="">Selecione...</option>
                            {f.options?.map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        ) : f.type === 'textarea' ? (
                          <textarea
                            className="textarea"
                            placeholder={f.help}
                            value={answers[f.id] || ''}
                            onChange={(e) => set(f.id, e.target.value)}
                          />
                        ) : (
                          <input
                            className="input"
                            type={f.type === 'phone' ? 'tel' : f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : f.type === 'number' ? 'number' : 'text'}
                            placeholder={f.help}
                            value={answers[f.id] || ''}
                            onChange={(e) => set(f.id, e.target.value)}
                          />
                        )}
                        {errors[f.id] && (
                          <span className="tiny" style={{ color: 'var(--danger)' }}>
                            {errors[f.id]}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>

              <div className="card pad-sm mt-20" style={{ background: 'var(--surface-2)', border: '1px dashed var(--line-strong)' }}>
                <div className="row between gap-12">
                  <div>
                    <div className="strong" style={{ fontSize: 12.5 }}>
                      Termo de voluntariado digital
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      Versão {db.term.version} · leitura obrigatória
                    </div>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setTermOpen(true)}>
                    Ler termo
                  </button>
                </div>
              </div>

              <Btn variant="primary" size="lg" block className="mt-20" type="submit">
                Enviar meu cadastro <ArrowRight size={17} />
              </Btn>
              <p className="tiny" style={{ textAlign: 'center', marginTop: 12, fontWeight: 500 }}>
                Ao enviar, você concorda com o tratamento dos seus dados conforme a LGPD.
              </p>
            </form>
          </div>
        )}
      </div>

      <Modal open={termOpen} onClose={() => setTermOpen(false)} title={db.term.title} subtitle={`Versão ${db.term.version} · atualizado em ${db.term.updatedAt}`} wide>
        <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--font)', fontSize: 13, lineHeight: 1.7, color: 'var(--ink-2)' }}>
          {db.term.body}
        </pre>
      </Modal>

    </div>
  );
};
