import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CalendarDays, Check, Clock, MapPin, ShieldCheck, TriangleAlert, UserRound, Users } from 'lucide-react';
import { supabase, isCloud } from '../lib/supabase';
import { Btn } from '../components/ui';

/**
 * Página pública (sem login) aberta pelo link enviado no WhatsApp:
 *   /escala/confirmar/<token>        → confirma presença
 *   /escala/indisponibilidade/<token> → avisa que não pode servir / pede troca
 *
 * O token é único por mensagem (notification_queue.action_token). Nada de senha:
 * quem tem o link pode agir só sobre a própria vaga, e nada mais do banco é
 * exposto — as funções wa_token_* são SECURITY DEFINER e devolvem apenas o
 * necessário para essa tela.
 */

type Info = {
  ok: boolean;
  kind?: string;
  queueStatus?: string;
  volunteerName?: string;
  eventTitle?: string;
  eventDate?: string;
  startTime?: string;
  location?: string;
  roleName?: string;
  slotStatus?: string;
  churchName?: string;
  signature?: string;
  action?: string;
  already?: boolean;
  error?: string;
};

const prettyDate = (iso?: string) => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-');
  const week = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const wd = week[new Date(`${iso}T12:00:00Z`).getUTCDay()];
  return `${wd}, ${d}/${m}/${y}`;
};

export const ScaleToken: React.FC = () => {
  const { acao = 'confirmar', token = '' } = useParams();
  const isSwap = acao === 'indisponibilidade';

  const [info, setInfo] = useState<Info | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'confirm' | 'swap' | null>(null);
  const [done, setDone] = useState<'confirmed' | 'swap' | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!supabase) {
      setError('Este app não está conectado ao banco (modo demonstração).');
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: rpcError } = await supabase.rpc('wa_token_info', { p_token: token });
    if (rpcError) setError(rpcError.message);
    else if (!data?.ok) setError(data?.error || 'Link inválido ou expirado.');
    else setInfo(data as Info);
    setLoading(false);
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (kind: 'confirm' | 'swap') => {
    if (!supabase) return;
    setBusy(kind);
    setError('');
    const { data, error: rpcError } =
      kind === 'confirm'
        ? await supabase.rpc('wa_token_confirm', { p_token: token })
        : await supabase.rpc('wa_token_swap', { p_token: token, p_reason: 'Avisado pelo link do WhatsApp' });
    setBusy(null);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    if (data?.ok === false) {
      setError(data?.error || 'Não foi possível registrar agora.');
      return;
    }
    setInfo((prev) => ({ ...(prev ?? { ok: true }), ...(data as Info) }));
    setDone(kind === 'confirm' ? 'confirmed' : 'swap');
  };

  const shell = (children: React.ReactNode) => (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--grad-hero)',
        display: 'grid',
        placeItems: 'center',
        padding: '32px 18px',
      }}
    >
      <div className="card pad" style={{ maxWidth: 520, width: '100%' }}>
        <div className="row between" style={{ marginBottom: 18 }}>
          <span className="chip sm primary">
            <ShieldCheck size={13} /> Link seguro · {info?.churchName || 'MEPB'}
          </span>
          <Link to="/" className="tiny" style={{ fontWeight: 700 }}>
            Abrir o app
          </Link>
        </div>
        {children}
        <div className="tiny mt-24" style={{ color: 'var(--muted)', lineHeight: 1.6 }}>
          {info?.signature || 'MEPB · Voluntários'} — este link é pessoal e vale só para a sua vaga.
        </div>
      </div>
    </div>
  );

  if (!isCloud) {
    return shell(
      <>
        <h1 className="h1" style={{ fontSize: 24 }}>
          Banco não configurado
        </h1>
        <p className="sub mt-8" style={{ fontSize: 14 }}>
          Este é o modo de demonstração: os links com token só funcionam no app publicado, conectado ao Supabase.
        </p>
      </>,
    );
  }

  if (loading) {
    return shell(
      <p className="sub" style={{ fontSize: 14 }}>
        Carregando sua escala…
      </p>,
    );
  }

  if (!info) {
    return shell(
      <>
        <div className="row gap-8" style={{ color: 'var(--danger)', fontWeight: 700 }}>
          <TriangleAlert size={16} /> Link indisponível
        </div>
        <p className="sub mt-12" style={{ fontSize: 14, lineHeight: 1.6 }}>
          {error || 'Não encontramos esta escala. Se você recebeu esta mensagem há muito tempo, peça um novo aviso à liderança.'}
        </p>
      </>,
    );
  }

  if (done) {
    return shell(
      <>
        <div className="row gap-8" style={{ color: 'var(--mint-ink)', fontWeight: 800 }}>
          <Check size={18} /> {done === 'confirmed' ? 'Presença confirmada!' : 'Pedido registrado!'}
        </div>
        <p className="sub mt-12" style={{ fontSize: 14, lineHeight: 1.65 }}>
          {done === 'confirmed'
            ? `Obrigado por confirmar, ${info.volunteerName?.split(' ')[0] || 'amigo(a)'}. A liderança já vê você como confirmado em ${info.eventTitle}.`
            : 'A liderança foi avisada e vai procurar alguém para cobrir a sua vaga. Obrigado por avisar com antecedência.'}
        </p>
        <div className="card pad-sm mt-16" style={{ background: 'var(--surface-2)' }}>
          <div className="tiny strong">{info.eventTitle}</div>
          <div className="tiny mt-4">
            {prettyDate(info.eventDate)} {info.startTime ? `· ${info.startTime}` : ''}
          </div>
        </div>
      </>,
    );
  }

  return shell(
    <>
      <div className="tiny strong" style={{ letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--muted)' }}>
        {isSwap ? 'Não vou poder servir' : 'Confirmar presença'}
      </div>
      <h1 className="h1 mt-8" style={{ fontSize: 26 }}>
        {info.eventTitle}
      </h1>
      <p className="sub mt-8" style={{ fontSize: 14 }}>
        Olá, {info.volunteerName?.split(' ')[0] || 'amigo(a)'}! Sua vaga está reservada — confirme abaixo.
      </p>

      <div className="col gap-10 mt-16">
        <div className="row gap-8 tiny" style={{ fontWeight: 600 }}>
          <CalendarDays size={14} /> {prettyDate(info.eventDate) || 'data a confirmar'}
        </div>
        {info.startTime && (
          <div className="row gap-8 tiny" style={{ fontWeight: 600 }}>
            <Clock size={14} /> {info.startTime}
          </div>
        )}
        {info.roleName && (
          <div className="row gap-8 tiny" style={{ fontWeight: 600 }}>
            <Users size={14} /> Função: {info.roleName}
          </div>
        )}
        {info.location && (
          <div className="row gap-8 tiny" style={{ fontWeight: 600 }}>
            <MapPin size={14} /> {info.location}
          </div>
        )}
        <div className="row gap-8 tiny" style={{ fontWeight: 600 }}>
          <UserRound size={14} /> {info.volunteerName}
        </div>
      </div>

      {error && (
        <div
          className="row gap-8 mt-16"
          style={{
            background: 'var(--danger-soft, #fdecec)',
            color: 'var(--danger, #9b1c1c)',
            borderRadius: 12,
            padding: '10px 12px',
            fontSize: 12.5,
            fontWeight: 600,
            alignItems: 'flex-start',
          }}
        >
          <TriangleAlert size={15} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      <div className="col gap-10 mt-24">
        {isSwap ? (
          <Btn
            variant="primary"
            block
            disabled={busy !== null}
            onClick={() => void run('swap')}
            icon={<TriangleAlert size={15} />}
          >
            {busy === 'swap' ? 'Registrando…' : 'Confirmar que não poderei servir'}
          </Btn>
        ) : (
          <Btn
            variant="primary"
            block
            disabled={busy !== null}
            onClick={() => void run('confirm')}
            icon={<Check size={15} />}
          >
            {busy === 'confirm' ? 'Confirmando…' : 'Confirmar presença'}
          </Btn>
        )}
        <Link
          to={`/escala/${isSwap ? 'confirmar' : 'indisponibilidade'}/${token}`}
          className="btn btn-outline"
          style={{ width: '100%' }}
        >
          {isSwap ? 'Na verdade, eu vou poder servir' : 'Não vou poder servir (pedir troca)'}
        </Link>
        <div className="tiny" style={{ color: 'var(--muted)', textAlign: 'center' }}>
          {info.slotStatus === 'confirmed' ? 'Você já está confirmado nesta escala.' : 'Sua confirmação ajuda a liderança a fechar a equipe.'}
        </div>
      </div>
    </>,
  );
};
