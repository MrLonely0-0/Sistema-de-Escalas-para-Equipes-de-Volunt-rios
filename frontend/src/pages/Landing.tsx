import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  ChevronDown,
  HeartPulse,
  MessageCircle,
  Music4,
  QrCode,
  Repeat2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wand2,
  BarChart3,
  Users,
  Clock3,
  Layers,
  AtSign,
  MapPin,
} from 'lucide-react';
import '../styles/landing.css';
import { Avatar } from '../components/ui';
import seal from '../assets/mepb-seal.png';
import logo from '../assets/mepb-logo.png';

const navItems = [
  ['Recursos', '#recursos'],
  ['Louvor', '#louvor'],
  ['Cuidado', '#cuidado'],
  ['Implantação', '#implantacao'],
  ['Dúvidas', '#faq'],
] as const;

const departments = [
  ['Louvor', '#349194'],
  ['Mídia & Projeção', '#0A4E50'],
  ['Recepção', '#4F8C88'],
  ['Sonoplastia', '#51181E'],
  ['Infantil', '#A98F5F'],
  ['Intercessão', '#042120'],
];

export const Landing: React.FC = () => {
  const [scrolled, setScrolled] = useState(false);
  const [faq, setFaq] = useState<number | null>(0);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="land">
      <header className={`land-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="land-wrap land-nav-inner">
          <Link to="/" className="brand" style={{ padding: 0 }}>
            <div className="brand-mark seal">
              <img src={seal} alt="MEPB" />
            </div>
            <div>
              <div className="brand-name">MEPB</div>
              <div className="brand-tag">voluntários</div>
            </div>
          </Link>
          <nav className="land-links">
            {navItems.map(([label, href]) => (
              <a key={href} href={href}>
                {label}
              </a>
            ))}
          </nav>
          <div className="row gap-8" style={{ marginLeft: 'auto' }}>
            <Link to="/login" className="btn btn-ghost hide-mobile">
              Entrar
            </Link>
            <Link to="/login" className="btn btn-primary">
              Acessar o app <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </header>

      {/* ================= HERO ================= */}
      <section className="land-hero">
        <div className="land-wrap land-hero-inner">
          <div>
            <span className="land-eyebrow">
              <span className="chip sm" style={{ height: 22, background: 'var(--sand)', color: 'var(--sand-ink)' }}>
                MEPB
              </span>
              Plataforma oficial de voluntários da igreja
            </span>
            <h1 className="land-h1">
              Mais que escalas,
              <br />
              <em>cuidado com pessoas</em>.
            </h1>
            <p className="land-sub">
              A Missão Evangélica Pentecostal do Brasil agora tem um só lugar para organizar o serviço: descubra a
              disponibilidade da equipe, monte escalas em 1 clique e acompanhe cada voluntário.
            </p>
            <div className="land-ctas">
              <Link to="/login" className="btn btn-primary btn-lg">
                Testar demonstração <ArrowRight size={17} />
              </Link>
              <a href="#recursos" className="btn btn-outline btn-lg">
                Conhecer recursos
              </a>
            </div>
            <div className="land-note">
              <span className="row gap-4">
                <ShieldCheck size={14} /> LGPD e termo digital
              </span>
              <span className="row gap-4">
                <MessageCircle size={14} /> WhatsApp oficial
              </span>
              <span className="row gap-4">
                <MapPin size={14} /> Recife · Pernambuco
              </span>
            </div>

            <div className="land-logos">
              <div className="eyebrow">Uma igreja, todos os ministérios</div>
              <div className="land-logos-row">
                {departments.map(([name, color]) => (
                  <span
                    key={name}
                    className="land-logo"
                    style={{ color: 'var(--ink-2)', textTransform: 'none', letterSpacing: 0, fontSize: 13, fontWeight: 650 }}
                  >
                    <span
                      style={{
                        display: 'inline-block',
                        width: 7,
                        height: 7,
                        borderRadius: 9,
                        background: color,
                        marginRight: 7,
                        verticalAlign: 'middle',
                      }}
                    />
                    {name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* visual do app */}
          <div className="hero-visual">
            <div className="hero-app">
              <div className="hero-app-bar">
                <div className="row gap-8">
                  <div className="hero-dots">
                    <i />
                    <i />
                    <i />
                  </div>
                  <span className="tiny" style={{ fontWeight: 700, color: 'var(--ink-2)' }}>
                    Escala · Fevereiro
                  </span>
                </div>
                <div className="row gap-6">
                  <span className="chip sm mint">78% preenchida</span>
                  <span className="chip sm primary">Gerar</span>
                </div>
              </div>

              <div className="row between" style={{ margin: '12px 0 4px' }}>
                <span className="tiny strong" style={{ color: 'var(--ink-2)' }}>
                  Domingo, 08 · 19h00
                </span>
                <span className="tiny" style={{ fontWeight: 500 }}>
                  14 funções
                </span>
              </div>

              <div className="hero-grid">
                {[
                  ['Ministro de Louvor', 'Ana Clara', '#349194', true],
                  ['Backing Vocal', 'Rebeca M.', '#6C2027', true],
                  ['Guitarrista', 'Samuel B.', '#4F8C88', true],
                  ['Baterista', 'Pedro H.', '#8A7550', false],
                  ['Operador de Projeção', 'Débora F.', '#0A4E50', true],
                  ['Recepção', '2 vagas', '#2F7D5B', false],
                ].map(([role, person, color, filled], i) => (
                  <div className={`hero-cell ${filled ? 'filled' : ''}`} key={i}>
                    <div className="tiny" style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '.02em' }}>
                      {role as string}
                    </div>
                    {filled ? (
                      <div className="hero-person">
                        <Avatar name={person as string} color={color as string} size={17} />
                        {person as string}
                      </div>
                    ) : (
                      <div className="hero-person" style={{ color: 'var(--accent)' }}>
                        <span
                          style={{
                            width: 17,
                            height: 17,
                            borderRadius: '50%',
                            border: '1.5px dashed var(--accent)',
                            display: 'inline-block',
                          }}
                        />
                        Vaga aberta
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div
                style={{
                  marginTop: 12,
                  borderRadius: 14,
                  background: 'var(--primary-050)',
                  padding: '11px 13px',
                }}
                className="row between"
              >
                <div>
                  <div className="tiny" style={{ color: 'var(--primary-700)', fontWeight: 750 }}>
                    Escala automática pronta
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    0 conflitos · carga equilibrada
                  </div>
                </div>
                <span className="chip sm primary">Publicar</span>
              </div>
            </div>

            <div className="hero-pill hero-float-1">
              <div className="tiny strong" style={{ color: 'var(--ink)', marginBottom: 7 }}>
                Disponibilidade
              </div>
              <div className="row gap-4" style={{ flexWrap: 'wrap', maxWidth: 190 }}>
                {['Dia inteiro', 'Manhã', 'Tarde', 'Noite'].map((t, i) => (
                  <span key={t} className={`avail-chip ${i === 0 ? 'on' : ''}`}>
                    {i === 0 ? '✓' : ''} {t}
                  </span>
                ))}
              </div>
            </div>

            <div className="hero-pill hero-float-2">
              <div className="tiny strong" style={{ color: 'var(--ink)' }}>
                Trocas inteligentes
              </div>
              <div className="row gap-8 mt-8">
                <Avatar name="Rebeca Menezes" color="#6C2027" size={26} />
                <span className="tiny" style={{ fontWeight: 600 }}>
                  Rebeca aceitou cobrir
                  <br />
                  <span style={{ color: 'var(--mint-ink)' }}>Domingo · Backing Vocal</span>
                </span>
              </div>
            </div>

            <div className="hero-pill hero-float-3">
              <div className="row gap-6">
                <span className="stat-icon" style={{ width: 28, height: 28, background: 'var(--mint)', color: 'var(--mint-ink)', marginBottom: 0, borderRadius: 9 }}>
                  <Check size={14} strokeWidth={3} />
                </span>
                <div className="tiny strong">
                  Check-in confirmado
                  <div style={{ fontWeight: 500, color: 'var(--muted)' }}>19:02 · +10 pontos</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= RECURSOS ================= */}
      <section className="land-section" style={{ paddingBottom: 24 }} id="recursos">
        <div className="land-wrap">
          <div className="land-center">
            <div className="land-kicker">Para líderes que querem sobrar tempo</div>
            <h2 className="land-h2">A igreja organizada de ponta a ponta, sem planilhas</h2>
            <p className="land-lead">
              Menos tempo montando escalas, mais tempo cuidando de gente. A plataforma conecta departamentos, funções,
              disponibilidade e comunicação em um só lugar.
            </p>
          </div>

          <div className="feat-grid">
            {[
              {
                icon: <Clock3 size={21} />,
                tone: 'lilac',
                title: 'Disponibilidade sem grupo de WhatsApp',
                text: 'No fim do mês o sistema pergunta quem pode servir. O voluntário responde pelo app e você vê tudo em um calendário.',
              },
              {
                icon: <Repeat2 size={21} />,
                tone: 'peach',
                title: 'Ninguém em dois lugares',
                text: 'O motor cruza horários e impede que a mesma pessoa seja escalada em dois ministérios no mesmo culto. Só Jesus é onipresente.',
              },
              {
                icon: <Wand2 size={21} />,
                tone: 'mint',
                title: 'Escala automática em 1 clique',
                text: 'Aptidão técnica, disponibilidade, equilíbrio de carga e times fechados. O robô sugere, você aprova e publica.',
              },
            ].map((f) => (
              <div className="feat" key={f.title}>
                <div className="feat-icon" style={{ background: `var(--${f.tone})`, color: `var(--${f.tone}-ink)` }}>
                  {f.icon}
                </div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            ))}
          </div>

          <div className="metric-strip">
            {[
              ['1 clique', 'para gerar a escala completa do mês'],
              ['0 conflitos', 'de horário entre ministérios'],
              ['+40%', 'de adesão nas respostas de disponibilidade'],
            ].map(([n, t]) => (
              <div className="metric" key={n}>
                <strong>{n}</strong>
                <p>{t}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= ESTRUTURA ================= */}
      <section className="land-section tint">
        <div className="land-wrap split">
          <div>
            <div className="land-kicker">Escalas que fazem sentido</div>
            <h2 className="land-h2">A igreja inteira em um calendário só</h2>
            <p className="land-lead">
              Multi-departamentos, funções e subfunções, descritivo de cargo e times fechados. Tudo conectado à escala do
              mês — com visão por função, por pessoa ou por culto.
            </p>
            <div className="checklist">
              {[
                ['Ministérios ilimitados', 'Cada um com líderes, administradores e permissões próprias.'],
                ['Descritivo de função', 'Horário de chegada, vestimenta e responsabilidades técnicas.'],
                ['Times e equipes fechadas', 'Escale "Banda A" ou "Recepção 1" inteiras em um toque.'],
                ['Tags inteligentes', 'Somente manhã, líder de turno, família/casal, em treinamento.'],
              ].map(([t, d]) => (
                <div className="checklist-item" key={t}>
                  <span className="tick">
                    <Check size={14} strokeWidth={3} />
                  </span>
                  <div>
                    <strong>{t}</strong>
                    <span>{d}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mock-frame tinted">
            <div className="mock-frame" style={{ padding: 16 }}>
              <div className="mock-title">
                <span className="tiny strong" style={{ color: 'var(--ink-2)' }}>
                  Fevereiro · Ministério de Louvor
                </span>
                <span className="chip sm mint">12 vagas preenchidas</span>
              </div>
              {[
                ['Ministro de Louvor', 'Ana Clara Ribeiro', '#349194', 'Confirmado'],
                ['Backing Vocal', 'Rebeca Menezes', '#6C2027', 'Confirmado'],
                ['Guitarrista', 'Felipe Arruda', '#4F8C88', 'Pendente'],
                ['Baixista', 'Vaga aberta', '#51181E', 'Candidatos: 3'],
                ['Baterista', 'Pedro Henrique', '#8A7550', 'Confirmado'],
              ].map(([r, p, c, s]) => (
                <div className="song-row" key={r as string}>
                  <Avatar name={p as string} color={c as string} size={28} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="tiny" style={{ fontWeight: 700, color: 'var(--ink)' }}>
                      {r}
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {p}
                    </div>
                  </div>
                  <span className={`chip sm ${s === 'Confirmado' ? 'mint' : s === 'Pendente' ? 'gold' : 'rose'}`}>{s}</span>
                </div>
              ))}
            </div>
            <div className="row gap-8 mt-12" style={{ padding: '0 4px' }}>
              <span className="chip mint">
                <CalendarCheck2 size={13} /> Disponibilidade coletada
              </span>
              <span className="chip peach">
                <Repeat2 size={13} /> 2 trocas resolvidas
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ================= LOUVOR ================= */}
      <section className="land-section" id="louvor">
        <div className="land-wrap split rev">
          <div className="mock-frame">
            <div className="mock-title">
              <div className="row gap-8">
                <span className="stat-icon" style={{ width: 32, height: 32, background: 'var(--lilac)', color: 'var(--lilac-ink)', marginBottom: 0, borderRadius: 10 }}>
                  <Music4 size={16} />
                </span>
                <div>
                  <div className="tiny strong" style={{ color: 'var(--ink)' }}>
                    Repertório · Culto de Domingo
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    Tom oficial: D · 4 músicas
                  </div>
                </div>
              </div>
              <span className="chip sm primary">Estante</span>
            </div>
            {[
              ['D', 'Ousado Amor', 'Isaias Saad'],
              ['G', 'Grande é o Senhor', 'Adhemar de Campos'],
              ['E', 'Nada Além do Sangue', 'Fernandinho'],
              ['A', 'Bondade de Deus', 'Isaias Saad'],
            ].map(([key, title, artist]) => (
              <div className="song-row" key={title}>
                <span className="key-badge">{key}</span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="tiny strong" style={{ color: 'var(--ink)' }}>
                    {title}
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    {artist}
                  </div>
                </div>
                <span className="chip sm" style={{ background: '#1DB954', color: '#fff' }}>
                  Spotify
                </span>
                <span className="chip sm outline">Cifra</span>
              </div>
            ))}
          </div>

          <div>
            <div className="land-kicker">Módulo de louvor</div>
            <h2 className="land-h2">Repertório, cifras e tons no mesmo lugar da escala</h2>
            <p className="land-lead">
              Chega de PDF perdido no grupo. O ministro monta o repertório do culto, define o tom oficial e a equipe abre
              a cifra no palco — integrado a Spotify, Deezer e Cifra Club.
            </p>
            <div className="checklist">
              {[
                ['Repertório por culto', 'Lista de músicas vinculada ao evento e ao roteiro.'],
                ['Integração com streaming', 'Ouça a referência exata da versão escolhida.'],
                ['Modo estante', 'Cifra limpa, fonte grande e rolagem automática no palco.'],
                ['Ordem de culto', 'Roteiro minuto a minuto sincronizado com toda a equipe.'],
              ].map(([t, d]) => (
                <div className="checklist-item" key={t}>
                  <span className="tick" style={{ background: 'var(--peach)', color: 'var(--peach-ink)' }}>
                    <Check size={14} strokeWidth={3} />
                  </span>
                  <div>
                    <strong>{t}</strong>
                    <span>{d}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================= CUIDADO ================= */}
      <section className="land-section tint" id="cuidado">
        <div className="land-wrap split">
          <div>
            <div className="land-kicker">Cuidado pastoral</div>
            <h2 className="land-h2">Como está o coração de quem serve?</h2>
            <p className="land-lead">
              O felicitômetro pergunta, de tempos em tempos, como o voluntário está se sentindo no serviço. A liderança
              recebe alertas de cansaço antes que a pessoa desista — e o reconhecimento mantém a equipe engajada.
            </p>
            <div className="checklist">
              {[
                ['Alertas de cuidado', 'Sinais de cansaço, desânimo ou sobrecarga chegam ao líder.'],
                ['Gamificação saudável', 'Pontos, medalhas e ranking por compromisso, não por competição.'],
                ['Aniversariantes', 'Painel do dia e do mês para celebrar cada pessoa.'],
                ['Relatórios de saúde', 'Absenteísmo, trocas por ministério e vagas descobertas.'],
              ].map(([t, d]) => (
                <div className="checklist-item" key={t}>
                  <span className="tick" style={{ background: 'var(--rose)', color: 'var(--rose-ink)' }}>
                    <HeartPulse size={14} />
                  </span>
                  <div>
                    <strong>{t}</strong>
                    <span>{d}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mock-frame" style={{ background: '#fff' }}>
            <div className="mock-title">
              <div>
                <div className="tiny strong" style={{ color: 'var(--ink)' }}>
                  Como você está hoje?
                </div>
                <div className="tiny" style={{ fontWeight: 500 }}>
                  Letícia Cavalcanti · Louvor
                </div>
              </div>
              <span className="chip sm gold">
                <Trophy size={12} /> 780 pts
              </span>
            </div>
            <div className="mood-scale">
              {['😖', '😕', '😐', '🙂', '😄'].map((f, i) => (
                <div className={`mood-face ${i === 3 ? 'sel' : ''}`} key={i}>
                  {f}
                </div>
              ))}
            </div>
            <div
              style={{
                marginTop: 14,
                borderRadius: 16,
                background: 'var(--gold)',
                padding: 14,
                fontSize: 12,
                color: 'var(--gold-ink)',
                lineHeight: 1.55,
              }}
            >
              <strong>Alerta para a liderança:</strong> duas semanas seguidas com energia baixa. Que tal um café e uma
              conversa antes do próximo ensaio?
            </div>
            <div className="row gap-8 mt-12">
              <span className="chip mint">
                <Trophy size={12} /> Pontualidade
              </span>
              <span className="chip lilac">
                <Sparkles size={12} /> 3 meses seguidos
              </span>
              <span className="chip peach">
                <Repeat2 size={12} /> Cobriu 4 trocas
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ================= MÓDULOS ================= */}
      <section className="land-section">
        <div className="land-wrap">
          <div className="land-center">
            <div className="land-kicker">Tudo incluído</div>
            <h2 className="land-h2">Um sistema, todos os ministérios</h2>
          </div>
          <div className="feat-grid" style={{ marginTop: 40 }}>
            {[
              { icon: <Layers size={20} />, tone: 'lilac', t: 'Multi-departamentos', d: 'Louvor, mídia, infantil, recepção, sonoplastia e intercessão — cada um com seus líderes.' },
              { icon: <Users size={20} />, tone: 'mint', t: 'Triagem de cadastros', d: 'Formulário personalizado com link próprio. Ninguém entra na escala sem aprovação.' },
              { icon: <CalendarCheck2 size={20} />, tone: 'sky', t: 'Templates de culto', d: 'Moldes reutilizáveis de demanda de pessoal para cada tipo de encontro.' },
              { icon: <QrCode size={20} />, tone: 'peach', t: 'Check-in por QR Code', d: 'Saiba quem chegou antes do culto começar e gere histórico de pontualidade.' },
              { icon: <BarChart3 size={20} />, tone: 'gold', t: 'Relatórios de saúde', d: 'Absenteísmo, carga por voluntário, vagas descobertas e crescimento.' },
              { icon: <Music4 size={20} />, tone: 'rose', t: 'Louvor integrado', d: 'Repertório, tons, cifras, Spotify, Deezer e modo estante.' },
            ].map((f) => (
              <div className="feat" key={f.t}>
                <div className="feat-icon" style={{ background: `var(--${f.tone})`, color: `var(--${f.tone}-ink)` }}>
                  {f.icon}
                </div>
                <h3>{f.t}</h3>
                <p>{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= DEPOIMENTOS ================= */}
      <section className="land-section tint">
        <div className="land-wrap">
          <div className="land-center">
            <div className="land-kicker">Quem usa, recomenda</div>
            <h2 className="land-h2">Eficiência que sobra tempo. Cuidado que transforma.</h2>
          </div>
          <div className="quote-grid">
            {[
              ['Montei a escala de fevereiro em cinco minutos. Antes eu passava a noite de domingo inteira no grupo de WhatsApp confirmando equipe.', 'Ana Clara Ribeiro', 'Ministério de Louvor'],
              ['O melhor é ver a disponibilidade de cada pessoa antes de escalar. Ninguém fica sobrecarregado e a recepção nunca fica desfalcada.', 'Mariana Prado', 'Líder de Recepção'],
              ['O felicitômetro mudou a forma como cuidamos. Já conseguimos conversar com dois voluntários antes que eles pedissem afastamento.', 'Pr. Josué Almeida', 'Pastoral · MEPB'],
            ].map(([q, n, c]) => (
              <div className="quote" key={n}>
                <div className="row gap-4" style={{ color: '#c9a24a' }}>
                  {'★★★★★'.split('').map((star, i) => (
                    <span key={i} style={{ fontSize: 13 }}>
                      {star}
                    </span>
                  ))}
                </div>
                <p>“{q}”</p>
                <div className="row gap-8" style={{ marginTop: 'auto' }}>
                  <Avatar name={n} color="#0A4E50" size={34} />
                  <div>
                    <div className="strong" style={{ fontSize: 12.5, color: 'var(--ink)' }}>
                      {n}
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {c}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= IMPLANTAÇÃO ================= */}
      <section className="land-section" id="implantacao">
        <div className="land-wrap">
          <div className="land-center">
            <div className="land-kicker">Implantação</div>
            <h2 className="land-h2">Sua equipe na escala em três passos</h2>
            <p className="land-lead">A plataforma já vem pronta. O que muda é a estrutura da igreja — e isso é rápido.</p>
          </div>
          <div className="pricing">
            {[
              {
                name: '1 · Estrutura',
                price: 'Dia 1',
                note: 'ministérios e funções',
                best: false,
                items: ['Cadastre os departamentos', 'Defina funções e descritivos', 'Crie os times fechados', 'Aplique as tags de perfil'],
              },
              {
                name: '2 · Pessoas',
                price: 'Dia 2',
                note: 'cadastro e triagem',
                best: true,
                items: ['Divulgue o formulário com QR Code', 'Aprove cadastros na triagem', 'Registre o termo e a LGPD', 'Importe a equipe atual'],
              },
              {
                name: '3 · Rotina',
                price: 'Dia 3',
                note: 'escalas no ar',
                best: false,
                items: ['Crie os templates de culto', 'Abra a coleta de disponibilidade', 'Gere e publique a escala', 'Acompanhe relatórios de saúde'],
              },
            ].map((p) => (
              <div className={`plan ${p.best ? 'best' : ''}`} key={p.name}>
                {p.best && <span className="plan-badge">Recomendado</span>}
                <div className="strong" style={{ fontSize: 15 }}>
                  {p.name}
                </div>
                <div className="plan-price" style={{ fontSize: 30 }}>
                  {p.price}
                  <span> {p.note}</span>
                </div>
                <Link to="/login" className={`btn ${p.best ? 'btn-primary' : 'btn-outline'} btn-block mt-16`}>
                  Começar
                </Link>
                <ul>
                  {p.items.map((i) => (
                    <li key={i}>
                      <Check size={15} strokeWidth={3} /> {i}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= FAQ ================= */}
      <section className="land-section tint" id="faq">
        <div className="land-wrap" style={{ maxWidth: 880 }}>
          <div className="land-center">
            <div className="land-kicker">Dúvidas</div>
            <h2 className="land-h2">Perguntas frequentes</h2>
          </div>
          <div style={{ marginTop: 32 }}>
            {[
              ['Preciso de um app separado para o louvor?', 'Não. A plataforma já inclui repertório por culto, definição de tom, cifras integradas ao Cifra Club e links para Spotify e Deezer. A equipe abre tudo no celular, inclusive em modo estante.'],
              ['Como funciona a escala automática?', 'O motor cruza as vagas exigidas pelo template do culto com o banco de voluntários aprovados, respeitando disponibilidade declarada, aptidão técnica, bloqueio de conflito de horário e equilíbrio de carga. Você revisa e publica.'],
              ['O voluntário precisa instalar algo?', 'Não. Ele recebe o link, preenche a disponibilidade pelo navegador e recebe os lembretes no WhatsApp. Se a igreja tiver app próprio, é possível integrar.'],
              ['Os dados estão protegidos pela LGPD?', 'Sim. O termo de voluntariado é aceito digitalmente, o consentimento é registrado com data e hora, e o titular pode solicitar acesso ou exclusão a qualquer momento.'],
              ['Serve para as congregações e campos da MEPB?', 'Sim. É possível criar múltiplas unidades, cada uma com seus departamentos, líderes e escalas, mantendo a visão consolidada da igreja.'],
            ].map(([q, a], i) => (
              <div className="faq-item" key={q}>
                <button className="faq-q" onClick={() => setFaq(faq === i ? null : i)} aria-expanded={faq === i}>
                  {q}
                  <ChevronDown
                    size={18}
                    style={{ transform: faq === i ? 'rotate(180deg)' : 'none', transition: 'transform .25s', flex: 'none' }}
                  />
                </button>
                {faq === i && <p className="faq-a">{a}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= CTA ================= */}
      <section className="land-section" style={{ paddingTop: 0 }}>
        <div className="land-wrap">
          <div className="land-cta">
            <span className="land-eyebrow" style={{ background: 'rgba(255,255,255,.14)', borderColor: 'rgba(255,255,255,.24)', color: '#fff' }}>
              <Sparkles size={13} /> Missão Evangélica Pentecostal do Brasil
            </span>
            <h2 style={{ marginTop: 18 }}>Comece hoje a cuidar de quem serve</h2>
            <p>Leve 5 minutos para colocar sua equipe no sistema. Sem planilha, sem caos.</p>
            <div className="row center gap-12 mt-24" style={{ flexWrap: 'wrap' }}>
              <Link to="/login" className="btn btn-lg" style={{ background: '#e3dac5', color: 'var(--primary-700)', borderColor: 'transparent' }}>
                Entrar na demonstração <ArrowRight size={17} />
              </Link>
              <Link to="/cadastro" className="btn btn-lg" style={{ background: 'rgba(255,255,255,.12)', color: '#fff', borderColor: 'rgba(255,255,255,.28)' }}>
                Ver formulário público
              </Link>
            </div>
          </div>

          <footer className="land-footer">
            <div className="row between wrap gap-16">
              <div className="row gap-10">
                <div className="brand-mark seal" style={{ width: 32, height: 32, borderRadius: 10, boxShadow: 'none' }}>
                  <img src={seal} alt="MEPB" />
                </div>
                <span className="strong" style={{ color: 'var(--ink)' }}>
                  MEPB · Voluntários
                </span>
                <span>© {new Date().getFullYear()} · Missão Evangélica Pentecostal do Brasil</span>
              </div>
              <div className="row gap-16 wrap">
                <a
                  href="https://www.instagram.com/igrejamepb/"
                  target="_blank"
                  rel="noreferrer"
                  className="row gap-4"
                  style={{ fontWeight: 600, color: 'var(--ink-2)' }}
                >
                  <AtSign size={14} /> @igrejamepb
                </a>
                <span>Termos de uso</span>
                <span>Privacidade / LGPD</span>
              </div>
            </div>
            <div className="row gap-12 mt-16" style={{ opacity: 0.8 }}>
              <img src={logo} alt="Logotipo oficial da MEPB" style={{ height: 34, width: 'auto' }} />
              <span className="tiny" style={{ fontWeight: 500 }}>
                “Servi ao Senhor com alegria.” — Salmos 100:2
              </span>
            </div>
          </footer>
        </div>
      </section>
    </div>
  );
};
