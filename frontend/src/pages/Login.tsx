import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ShieldCheck, Sparkles } from 'lucide-react';
import { useApp } from '../lib/store';
import { Avatar } from '../components/ui';
import logo from '../assets/mepb-logo.png';

export const Login: React.FC = () => {
  const { login, db } = useApp();
  const nav = useNavigate();
  const [email, setEmail] = useState('ana.ribeiro@email.com');
  const [password, setPassword] = useState('mepb2027');

  const enter = (role: 'admin' | 'leader' | 'volunteer') => {
    login(role);
    nav('/app');
  };

  const demo = [
    { role: 'admin' as const, name: db.volunteers.find((v) => v.id === 'vol_1')?.name || '', title: 'Administradora', desc: 'Acesso total: escalas, pessoas, relatórios', color: '#0A4E50' },
    { role: 'leader' as const, name: db.volunteers.find((v) => v.id === 'vol_13')?.name || '', title: 'Líder de Recepção', desc: 'Gestão do ministério e aprovações', color: '#2F7D5B' },
    { role: 'volunteer' as const, name: db.volunteers.find((v) => v.id === 'vol_5')?.name || '', title: 'Voluntária', desc: 'Minha agenda, disponibilidade e trocas', color: '#51181E' },
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,1fr)' }} className="login-grid">
      {/* Lado marca */}
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(150deg, #042120 0%, #0a4e50 48%, #2a6f74 100%)',
          color: '#fff',
          padding: '44px 52px',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(50% 40% at 75% 12%, rgba(129,180,177,.28), transparent 70%), radial-gradient(40% 40% at 8% 88%, rgba(81,24,30,.42), transparent 70%)',
          }}
        />
        <Link to="/" className="row gap-8" style={{ position: 'relative', color: 'rgba(255,255,255,.9)', fontSize: 13, fontWeight: 600 }}>
          <ArrowLeft size={16} /> Voltar ao site
        </Link>

        <div style={{ position: 'relative', marginTop: 'auto', marginBottom: 'auto', maxWidth: 460 }}>
          <div style={{ background: '#fff', borderRadius: 22, padding: '16px 20px', width: 158, boxShadow: '0 20px 50px -20px rgba(0,0,0,.5)', marginBottom: 24 }}>
            <img src={logo} alt="Missão Evangélica Pentecostal do Brasil" style={{ width: '100%', display: 'block' }} />
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, letterSpacing: '.16em', textTransform: 'uppercase', color: 'rgba(255,255,255,.62)' }}>
            MEPB · Voluntários
          </div>
          <h1 style={{ color: '#fff', fontSize: 38, lineHeight: 1.12, letterSpacing: '-0.03em', fontWeight: 800, marginTop: 10, fontFamily: 'var(--font-serif)' }}>
            Servir é dom.
            <br />
            <span style={{ color: '#e3dac5' }}>Cuidar é missão.</span>
          </h1>
          <p style={{ marginTop: 16, fontSize: 15, lineHeight: 1.6, color: 'rgba(255,255,255,.82)', maxWidth: 380 }}>
            A plataforma de escalas da Missão Evangélica Pentecostal do Brasil: disponibilidade da equipe, escalas em
            1 clique e cuidado com cada voluntário.
          </p>
          <div className="col gap-12" style={{ marginTop: 28 }}>
            {[
              'Escala automática que respeita disponibilidade e aptidão',
              'Trocas inteligentes com notificação no WhatsApp',
              'Check-in por QR Code e relatórios de saúde da escala',
            ].map((t) => (
              <div key={t} className="row gap-8" style={{ fontSize: 13.5, fontWeight: 550, color: 'rgba(255,255,255,.92)' }}>
                <span style={{ width: 22, height: 22, borderRadius: '50%', background: 'rgba(255,255,255,.18)', display: 'grid', placeItems: 'center', flex: 'none' }}>
                  <Check size={13} strokeWidth={3} />
                </span>
                {t}
              </div>
            ))}
          </div>
        </div>

        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: 'rgba(255,255,255,.65)' }}>
          <ShieldCheck size={16} /> Em conformidade com a LGPD · Termo de voluntariado digital
        </div>
      </div>

      {/* Lado formulário */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 24px', background: 'var(--surface)' }}>
        <div style={{ width: '100%', maxWidth: 400 }}>
          <div className="row gap-6" style={{ color: 'var(--primary)', fontWeight: 700, fontSize: 12 }}>
            <Sparkles size={14} /> Ambiente de demonstração
          </div>
          <h2 style={{ fontSize: 27, marginTop: 10 }}>Entrar na MEPB</h2>
          <p className="sub" style={{ marginTop: 6 }}>Escolha um perfil para explorar o sistema completo.</p>

          <div className="col gap-8" style={{ marginTop: 24 }}>
            {demo.map((d) => (
              <button
                key={d.role}
                onClick={() => enter(d.role)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 14px',
                  borderRadius: 16,
                  border: '1px solid var(--line)',
                  background: 'var(--surface)',
                  textAlign: 'left',
                  transition: 'all .2s var(--ease)',
                }}
                className="card-hover"
              >
                <Avatar name={d.name} color={d.color} size={38} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="strong" style={{ fontSize: 13.5 }}>
                    {d.name}
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    {d.title} · {d.desc}
                  </div>
                </div>
                <ArrowRight size={17} style={{ color: 'var(--muted)' }} />
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '22px 0', color: 'var(--muted-2)' }}>
            <span style={{ height: 1, background: 'var(--line)', flex: 1 }} />
            <span className="tiny">ou entre com e-mail</span>
            <span style={{ height: 1, background: 'var(--line)', flex: 1 }} />
          </div>

          <form
            className="col gap-14"
            onSubmit={(e) => {
              e.preventDefault();
              enter('admin');
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div className="field">
              <label>E-mail</label>
              <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} type="email" />
            </div>
            <div className="field">
              <label>Senha</label>
              <input className="input" value={password} onChange={(e) => setPassword(e.target.value)} type="password" />
            </div>
            <div className="row between">
              <label className="check">
                <input type="checkbox" defaultChecked />
                <span style={{ fontSize: 12.5 }}>Continuar conectado</span>
              </label>
              <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--primary)' }}>
                Esqueci a senha
              </button>
            </div>
            <button className="btn btn-primary btn-lg btn-block" type="submit">
              Entrar <ArrowRight size={17} />
            </button>
          </form>

          <p className="sub" style={{ textAlign: 'center', marginTop: 18, fontSize: 12.5 }}>
            Ainda não tem cadastro?{' '}
            <Link to="/cadastro" style={{ color: 'var(--primary)', fontWeight: 700 }}>
              Quero servir na MEPB
            </Link>
          </p>
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .login-grid { grid-template-columns: 1fr !important; }
          .login-grid > div:first-child { display: none !important; }
        }
      `}</style>
    </div>
  );
};
