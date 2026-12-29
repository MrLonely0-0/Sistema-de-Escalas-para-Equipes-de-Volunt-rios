import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartPulse,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  Moon,
  Music4,
  Phone,
  ShieldCheck,
  Sun,
  TriangleAlert,
  User,
} from 'lucide-react';
import '../styles/auth.css';
import { Btn, Field } from '../components/ui';
import { configError } from '../lib/supabase';
import { useApp } from '../lib/store';
import { useTheme } from '../lib/theme';
import { formatPhone, openWhatsApp } from '../lib/whatsapp';
import seal from '../assets/mepb-seal.png';

type Mode = 'login' | 'signup' | 'access' | 'forgot';

const DEMOS = [
  { role: 'admin' as const, label: 'Administrador', who: 'Ana Clara' },
  { role: 'leader' as const, label: 'Líder', who: 'Mariana' },
  { role: 'volunteer' as const, label: 'Voluntário', who: 'Rebeca' },
];

export const Auth: React.FC = () => {
  const {
    session,
    db,
    login,
    loginWithPassword,
    requestAccess,
    requestPasswordReset,
    notify,
    cloudMode,
    pendingApproval,
    logout,
  } = useApp();
  const [busy, setBusy] = useState(false);
  const { resolved, toggle } = useTheme();
  const nav = useNavigate();

  const [mode, setMode] = useState<Mode>('login');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<null | { kind: 'access' | 'forgot'; protocol?: string; email?: string }>(null);

  const [loginForm, setLoginForm] = useState({ email: '', password: '', remember: true });
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    departmentId: '',
    message: '',
    password: '',
    confirm: '',
    consent: false,
  });

  useEffect(() => {
    if (session) nav('/app', { replace: true });
  }, [session, nav]);

  const departments = useMemo(() => db.departments.filter((d) => d.active), [db.departments]);
  const churchNumber = db.settings.whatsappNumber;

  const go = (next: Mode) => {
    setMode(next);
    setError('');
    setSuccess(null);
  };

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (configError) {
      setError(configError);
      return;
    }
    if (!loginForm.email.trim() || !loginForm.password) {
      setError('Informe e-mail e senha.');
      return;
    }
    setBusy(true);
    try {
      const res = await loginWithPassword(loginForm.email, loginForm.password);
      if (!res.ok) setError(res.error || 'Não foi possível entrar.');
      else nav('/app', { replace: true });
    } finally {
      setBusy(false);
    }
  };

  const submitSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('A senha precisa de pelo menos 6 caracteres.');
      return;
    }
    if (form.password !== form.confirm) {
      setError('As senhas não conferem.');
      return;
    }
    if (!form.consent) {
      setError('É preciso aceitar o termo de voluntariado e a LGPD.');
      return;
    }
    setBusy(true);
    try {
      const res = await requestAccess({
        name: form.name,
        email: form.email,
        phone: form.phone,
        departmentId: form.departmentId || undefined,
        message: form.message,
        tempPassword: form.password,
        password: form.password,
      });
      if (!res.ok) {
        setError(res.error || 'Não foi possível enviar o cadastro.');
        return;
      }
      setSuccess({ kind: 'access', email: form.email });
    } finally {
      setBusy(false);
    }
  };

  const submitAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await requestAccess({
        name: form.name,
        email: form.email,
        phone: form.phone,
        departmentId: form.departmentId || undefined,
        message: form.message,
        password: form.password || undefined,
      });
      if (!res.ok) {
        setError(res.error || 'Não foi possível enviar a solicitação.');
        return;
      }
      setSuccess({ kind: 'access', email: form.email });
    } finally {
      setBusy(false);
    }
  };

  const submitForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await requestPasswordReset(form.email);
      if (!res.ok) {
        setError(res.error || 'Não foi possível abrir o pedido.');
        return;
      }
      setSuccess({ kind: 'forgot', protocol: res.token, email: form.email });
      notify(
        cloudMode
          ? 'Enviamos um link de redefinição para o seu e-mail'
          : 'Pedido de redefinição registrado',
        'success',
      );
    } finally {
      setBusy(false);
    }
  };

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const headline =
    mode === 'login'
      ? { title: 'Bem-vindo de volta', sub: 'Entre com seu e-mail e senha para acessar a escala.' }
      : mode === 'signup'
        ? { title: 'Criar conta', sub: 'Seu cadastro passa pela liderança antes de liberar as escalas.' }
        : mode === 'access'
          ? { title: 'Solicitar acesso', sub: 'Já serve na igreja? Peça seu acesso ao app.' }
          : { title: 'Esqueci minha senha', sub: 'Informe o e-mail da sua conta para abrir um pedido.' };

  return (
    <div className="au-page">
      <div className="au-bg" />
      <div className="au-card">
        {/* ---------- marca ---------- */}
        <aside className="au-aside">
          <div className="au-logo">
            <img src={seal} alt="Selo da MEPB" />
          </div>
          <div className="au-brand">
            MEPB
            <span>Voluntários</span>
          </div>
          <h1 className="au-headline">
            Servir é dom.
            <br />
            <em>Cuidar é missão.</em>
          </h1>
          <p>
            Missão Evangélica Pentecostal do Brasil — escalas, disponibilidade e cuidado com quem serve, em um só lugar.
          </p>
          <div className="au-points">
            <div className="au-point">
              <CalendarCheck2 size={15} /> Escalas automáticas em 1 clique
            </div>
            <div className="au-point">
              <Music4 size={15} /> Repertório, cifras e modo estante
            </div>
            <div className="au-point">
              <HeartPulse size={15} /> Cuidado pastoral e felicitômetro
            </div>
            <div className="au-point">
              <ShieldCheck size={15} /> Termo digital e LGPD
            </div>
          </div>
          <div className="au-verse">“Servi ao Senhor com alegria.” — Salmos 100:2</div>
        </aside>

        {/* ---------- formulário ---------- */}
        <section className="au-panel">
          <div className="au-mobile-brand">
            <div className="au-logo" style={{ width: 46, height: 46, borderRadius: 14, padding: 5 }}>
              <img src={seal} alt="Selo da MEPB" />
            </div>
            <div>
              <div className="strong" style={{ fontSize: 14, color: 'var(--ink)' }}>
                MEPB · Voluntários
              </div>
              <div className="tiny" style={{ fontWeight: 500 }}>
                {db.settings.city}
              </div>
            </div>
          </div>

          <div className="au-top">
            <div>
              <div className="au-title">{headline.title}</div>
              <div className="au-sub">{headline.sub}</div>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={toggle}
              aria-label={resolved === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
              title={resolved === 'dark' ? 'Modo claro' : 'Modo escuro'}
              style={{ border: '1px solid var(--line)', flex: 'none' }}
            >
              {resolved === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>

          {(mode === 'login' || mode === 'signup') && (
            <div className="au-tabs" role="tablist">
              <button className={mode === 'login' ? 'on' : ''} onClick={() => go('login')} role="tab" aria-selected={mode === 'login'}>
                Entrar
              </button>
              <button className={mode === 'signup' ? 'on' : ''} onClick={() => go('signup')} role="tab" aria-selected={mode === 'signup'}>
                Criar conta
              </button>
            </div>
          )}

          {configError && (
            <div className="au-alert error" style={{ marginBottom: 12 }}>
              <TriangleAlert size={15} />
              <span>{configError}</span>
            </div>
          )}

          {error && (
            <div className="au-alert error" style={{ marginBottom: 12 }}>
              <TriangleAlert size={15} />
              <span>{error}</span>
            </div>
          )}

          {/* ---------- sucesso ---------- */}
          {pendingApproval && !success && (
            <div className="au-form">
              <div className="au-alert" style={{ background: 'var(--mint)', color: 'var(--mint-ink)' }}>
                <CheckCircle2 size={16} />
                <span>Conta criada! Falta só a aprovação da liderança.</span>
              </div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, marginTop: 4 }}>Acesso em análise</h2>
              <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6 }}>
                Seu cadastro chegou para a liderança da MEPB. Assim que for aprovado, você entra com o e-mail e a senha
                que acabou de criar. Se demorar, fale com a pessoa que te convidou.
              </p>
              <Btn variant="outline" block onClick={() => void logout()} icon={<ArrowLeft size={16} />}>
                Voltar para o login
              </Btn>
            </div>
          )}

          {success && (
            <div className="au-success">
              <div className="au-success-icon">
                <CheckCircle2 size={30} />
              </div>
              <h3>{success.kind === 'access' ? 'Cadastro enviado!' : 'Pedido registrado'}</h3>
              <p>
                {success.kind === 'access'
                  ? 'A liderança da MEPB vai analisar seu cadastro e liberar o acesso. Você recebe a confirmação no WhatsApp informado.'
                  : 'A liderança recebe o pedido no painel do app e envia uma senha temporária para o seu e-mail.'}
              </p>
              {success.protocol && <div className="au-protocol">Protocolo {success.protocol}</div>}
              <div className="au-steps">
                {(success.kind === 'access'
                  ? [
                      ['1', 'Recebemos seus dados', 'Sua solicitação já está na triagem da liderança.'],
                      ['2', 'Conversa rápida', 'O líder do ministério chama você no WhatsApp.'],
                      ['3', 'Acesso liberado', 'Você recebe a senha temporária e entra no app.'],
                    ]
                  : [
                      ['1', 'Pedido aberto', 'A liderança vê o pedido em Configurações → Acessos.'],
                      ['2', 'Validação', 'Confirmamos sua identidade pelo WhatsApp cadastrado.'],
                      ['3', 'Nova senha', 'Você recebe a senha temporária e troca no primeiro acesso.'],
                    ]
                ).map(([n, t, d]) => (
                  <div className="au-step" key={n}>
                    <i>{n}</i>
                    <span>
                      <b>{t}</b>
                      <br />
                      {d}
                    </span>
                  </div>
                ))}
              </div>
              <div className="row center gap-8 mt-24" style={{ flexWrap: 'wrap' }}>
                {churchNumber && (
                  <Btn
                    variant="outline"
                    size="sm"
                    icon={<MessageCircle size={14} />}
                    onClick={() =>
                      openWhatsApp(
                        churchNumber,
                        success.kind === 'access'
                          ? `Olá! Acabei de enviar meu cadastro no app da MEPB (${success.email}). Meu nome é ${form.name}.`
                          : `Olá! Abri um pedido de redefinição de senha no app da MEPB (${success.email}). Protocolo ${success.protocol}.`,
                      )
                    }
                  >
                    Falar no WhatsApp
                  </Btn>
                )}
                <Btn variant="primary" size="sm" onClick={() => go('login')} iconRight={<ArrowRight size={14} />}>
                  Voltar para o login
                </Btn>
              </div>
            </div>
          )}

          {/* ---------- login ---------- */}
          {!success && !pendingApproval && mode === 'login' && (
            <form className="au-form" onSubmit={submitLogin} noValidate>
              <Field label="E-mail">
                <div className="au-pass">
                  <input
                    className="input"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="voce@mepb.org.br"
                    value={loginForm.email}
                    onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                    style={{ paddingLeft: 36 }}
                  />
                  <Mail size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                </div>
              </Field>
              <Field label="Senha">
                <div className="au-pass">
                  <input
                    className="input"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                    style={{ paddingLeft: 36 }}
                  />
                  <Lock size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                  <button type="button" onClick={() => setShowPass((v) => !v)} aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'} style={{ right: 6, left: 'auto' }}>
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </Field>
              <div className="au-links">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={loginForm.remember}
                    onChange={(e) => setLoginForm({ ...loginForm, remember: e.target.checked })}
                  />
                  <span style={{ fontSize: 12.5 }}>Continuar conectado</span>
                </label>
                <button type="button" className="au-link" onClick={() => go('forgot')}>
                  Esqueci minha senha
                </button>
              </div>
              <Btn type="submit" variant="primary" size="lg" block disabled={busy} iconRight={<ArrowRight size={17} />}>
                {busy ? 'Entrando…' : 'Entrar'}
              </Btn>
              <div className="au-links" style={{ justifyContent: 'center' }}>
                <span className="tiny" style={{ fontWeight: 550 }}>
                  Ainda não tem acesso?{' '}
                  <button type="button" className="au-link" style={{ fontSize: 'inherit' }} onClick={() => go('access')}>
                    Solicitar acesso
                  </button>
                </span>
              </div>

              {!cloudMode && (
                <>
                  <div className="au-divider">ou teste um perfil</div>
                  <div className="au-demos">
                    {DEMOS.map((d) => (
                      <button key={d.role} type="button" className="au-demo" onClick={() => login(d.role)}>
                        <div>
                          <strong>{d.label}</strong>
                          <span>{d.who}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}
              <div className="au-foot">
                É voluntário e ainda não preencheu a ficha?{' '}
                <Link to="/cadastro">Formulário de voluntariado</Link>
              </div>
            </form>
          )}

          {/* ---------- criar conta ---------- */}
          {!success && !pendingApproval && mode === 'signup' && (
            <form className="au-form" onSubmit={submitSignup} noValidate>
              <Field label="Nome completo" required>
                <div className="au-pass">
                  <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Como no documento" autoComplete="name" style={{ paddingLeft: 36 }} />
                  <User size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                </div>
              </Field>
              <div className="au-row2">
                <Field label="E-mail" required>
                  <input className="input" type="email" inputMode="email" autoComplete="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="voce@email.com" />
                </Field>
                <Field label="WhatsApp" required>
                  <input className="input" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="(81) 99999-9999" />
                </Field>
              </div>
              <Field label="Ministério de interesse" hint="Se ainda não sabe, deixe em branco — a liderança ajuda na triagem.">
                <select className="input" value={form.departmentId} onChange={(e) => set('departmentId', e.target.value)}>
                  <option value="">Ainda não sei</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="au-row2">
                <Field label="Senha" required hint="Mínimo 6 caracteres">
                  <input className="input" type="password" autoComplete="new-password" value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="••••••••" />
                </Field>
                <Field label="Confirmar senha" required>
                  <input className="input" type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => set('confirm', e.target.value)} placeholder="••••••••" />
                </Field>
              </div>
              <label className="check" style={{ alignItems: 'flex-start' }}>
                <input type="checkbox" checked={form.consent} onChange={(e) => set('consent', e.target.checked)} style={{ marginTop: 2 }} />
                <span style={{ fontSize: 11.5, lineHeight: 1.55 }}>
                  Aceito o termo de voluntariado e o tratamento dos meus dados conforme a LGPD.
                </span>
              </label>
              <Btn type="submit" variant="primary" size="lg" block iconRight={<ArrowRight size={17} />}>
                Criar conta
              </Btn>
              <div className="au-foot">
                Já tem conta?{' '}
                <button type="button" className="au-link" style={{ fontSize: 'inherit' }} onClick={() => go('login')}>
                  Entrar
                </button>
              </div>
            </form>
          )}

          {/* ---------- solicitar acesso ---------- */}
          {!success && !pendingApproval && mode === 'access' && (
            <form className="au-form" onSubmit={submitAccess} noValidate>
              <Field label="Nome completo" required>
                <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Como a liderança te conhece" autoComplete="name" />
              </Field>
              <div className="au-row2">
                <Field label="E-mail" required>
                  <input className="input" type="email" inputMode="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="voce@email.com" />
                </Field>
                <Field label="WhatsApp" required>
                  <input className="input" type="tel" inputMode="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="(81) 99999-9999" />
                </Field>
              </div>
              <Field label="Ministério">
                <select className="input" value={form.departmentId} onChange={(e) => set('departmentId', e.target.value)}>
                  <option value="">Onde você já serve?</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Mensagem para a liderança" hint="Conte em uma linha onde serve e há quanto tempo.">
                <textarea className="input" rows={3} value={form.message} onChange={(e) => set('message', e.target.value)} placeholder="Ex.: sirvo na recepção há 2 anos e quero acompanhar a escala por aqui." />
              </Field>
              <Btn type="submit" variant="primary" size="lg" block iconRight={<ArrowRight size={17} />}>
                Enviar solicitação
              </Btn>
              <div className="au-foot">
                <button type="button" className="au-link" style={{ fontSize: 'inherit' }} onClick={() => go('login')}>
                  <ArrowLeft size={12} style={{ verticalAlign: -1, marginRight: 4 }} />
                  Voltar para o login
                </button>
              </div>
            </form>
          )}

          {/* ---------- esqueci a senha ---------- */}
          {!success && !pendingApproval && mode === 'forgot' && (
            <form className="au-form" onSubmit={submitForgot} noValidate>
              <div className="au-alert ok">
                <ShieldCheck size={15} />
                <span>
                  Por segurança, a liderança confirma sua identidade antes de gerar a nova senha. O pedido aparece no
                  painel do app imediatamente.
                </span>
              </div>
              <Field label="E-mail da conta" required hint="Use o mesmo e-mail do seu cadastro.">
                <div className="au-pass">
                  <input className="input" type="email" inputMode="email" autoComplete="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="voce@mepb.org.br" style={{ paddingLeft: 36 }} />
                  <Mail size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                </div>
              </Field>
              <Btn type="submit" variant="primary" size="lg" block icon={<KeyRound size={16} />}>
                Solicitar nova senha
              </Btn>
              <div className="au-foot">
                <button type="button" className="au-link" style={{ fontSize: 'inherit' }} onClick={() => go('login')}>
                  <ArrowLeft size={12} style={{ verticalAlign: -1, marginRight: 4 }} />
                  Voltar para o login
                </button>
              </div>
            </form>
          )}

          {!success && mode !== 'login' && (
            <p className="tiny" style={{ marginTop: 14, fontWeight: 500, lineHeight: 1.6, textAlign: 'center' }}>
              <Phone size={11} style={{ verticalAlign: -1, marginRight: 4 }} />
              Precisa de ajuda? {churchNumber ? formatPhone(churchNumber) : 'Fale com a secretaria da igreja.'}
            </p>
          )}

          <div className="au-foot" style={{ marginTop: mode === 'login' ? undefined : 18 }}>
            <ShieldCheck size={12} style={{ verticalAlign: -1, marginRight: 4 }} />
            Ambiente seguro · dados tratados conforme a LGPD · MEPB {new Date().getFullYear()}
          </div>
        </section>
      </div>
    </div>
  );
};
