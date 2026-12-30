import React, { useEffect, useState } from 'react';
import { PlugZap, RefreshCw, Send, Smartphone, Unplug, PlayCircle, Check } from 'lucide-react';
import { Btn, Card, SectionTitle } from './ui';
import { useApp } from '../lib/store';
import { formatPhone } from '../lib/whatsapp';
import { relativeTime } from '../lib/utils';
import {
  connectWhatsApp,
  disconnectWhatsApp,
  fetchWhatsAppStatus,
  runWhatsAppNow,
  selfTestWhatsApp,
  testWhatsApp,
  whatsappServiceEnabled,
  type WhatsAppStatus,
} from '../lib/whatsappService';

/**
 * Cartão de conexão do WhatsApp Web (QR Code).
 * Usado na aba WhatsApp e em Configurações → Integrações — assim existe um só
 * lugar para parear, desconectar e ver o estado da fila.
 */
export const WhatsAppConnect: React.FC<{ title?: string; sub?: string }> = ({
  title = 'Conexão do WhatsApp',
  sub = 'Leia o QR Code uma vez: a sessão fica salva e o app envia os lembretes sozinho',
}) => {
  const { me, notify } = useApp();
  const [wa, setWa] = useState<WhatsAppStatus | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!whatsappServiceEnabled) return;
    let alive = true;
    const load = async () => {
      try {
        const status = await fetchWhatsAppStatus();
        if (!alive) return;
        setWa(status);
        setError('');
      } catch (err) {
        if (!alive) return;
        setError(err instanceof Error ? err.message : 'Não foi possível falar com o serviço.');
      }
    };
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const withBusy = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Falha na integração', 'danger');
    } finally {
      setBusy(false);
    }
  };

  if (!whatsappServiceEnabled) {
    return (
      <Card pad>
        <SectionTitle title={title} sub={sub} />
        <div className="col gap-12">
          <div className="au-alert" style={{ background: 'var(--gold-050, #fbf4e4)', color: 'var(--gold-ink, #6b5320)' }}>
            <PlugZap size={16} />
            <span>O serviço de WhatsApp ainda não está configurado nesta build.</span>
          </div>
          <p className="sub" style={{ fontSize: 12.5, lineHeight: 1.65 }}>
            Suba a pasta <code>whatsapp/</code> no Render (veja <code>whatsapp/README.md</code>) e defina{' '}
            <code>VITE_WHATSAPP_SERVICE_URL</code> com o endereço do serviço. Depois volte aqui para ler o QR Code.
          </p>
          <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.6 }}>
            Enquanto isso, o modo link (<code>wa.me</code>) continua funcionando — gratuito e sem servidor.
          </div>
        </div>
      </Card>
    );
  }

  const connected = wa?.status === 'connected';

  return (
    <Card pad>
      <SectionTitle title={title} sub={sub} />

      <div className="row between wrap gap-10">
        <span
          className="chip"
          style={{
            background:
              connected ? 'var(--mint)' : wa?.status === 'qr' ? 'var(--gold-050, #fbf4e4)' : 'var(--surface-3)',
            color:
              connected ? 'var(--mint-ink)' : wa?.status === 'qr' ? 'var(--gold-ink, #6b5320)' : 'var(--muted)',
          }}
        >
          <Smartphone size={13} />
          {connected
            ? `Conectado${wa?.phone ? ` · ${formatPhone(wa.phone)}` : ''}`
            : wa?.status === 'qr'
              ? 'Aguardando leitura do QR'
              : wa?.status === 'error'
                ? 'Erro na conexão'
                : 'Iniciando…'}
        </span>
        <div className="row gap-8">
          <Btn
            size="xs"
            variant="ghost"
            icon={<RefreshCw size={13} />}
            disabled={busy}
            onClick={() => withBusy(async () => setWa(await fetchWhatsAppStatus()))}
          >
            Atualizar
          </Btn>
          {!connected && (
            <Btn
              size="xs"
              variant="primary"
              icon={<Smartphone size={13} />}
              disabled={busy}
              onClick={() =>
                withBusy(async () => {
                  await connectWhatsApp();
                  notify('Gerando o QR Code…', 'success');
                  setWa(await fetchWhatsAppStatus());
                })
              }
            >
              {wa?.status === 'qr' ? 'Gerar novo QR' : 'Conectar WhatsApp'}
            </Btn>
          )}
          {connected && (
            <Btn
              size="xs"
              variant="outline"
              icon={<Unplug size={13} />}
              disabled={busy}
              onClick={() =>
                withBusy(async () => {
                  await disconnectWhatsApp();
                  notify('WhatsApp desconectado', 'success');
                  setWa(await fetchWhatsAppStatus());
                })
              }
            >
              Desconectar
            </Btn>
          )}
        </div>
      </div>

      {wa?.status === 'qr' && wa.qr && (
        <div className="col gap-10 mt-16" style={{ alignItems: 'center' }}>
          <div style={{ background: '#fff', padding: 12, borderRadius: 16, border: '1px solid var(--line)' }}>
            <img src={wa.qr} alt="QR Code para conectar o WhatsApp" width={240} height={240} />
          </div>
          <ol className="tiny" style={{ fontWeight: 500, lineHeight: 1.7, paddingLeft: 18, margin: 0 }}>
            <li>Abra o WhatsApp no celular da igreja</li>
            <li>
              Toque em <strong>Aparelhos conectados</strong> → <strong>Conectar aparelho</strong>
            </li>
            <li>Leia o código acima (ele renova sozinho a cada ~20 s)</li>
          </ol>
        </div>
      )}

      {connected && (
        <div className="col gap-12 mt-16">
          <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.65 }}>
            Última verificação: {wa?.lastRun ? relativeTime(wa.lastRun) : 'ainda não rodou'} ·{' '}
            {wa?.lastRunResult?.sent ?? 0} mensagem(ns) enviada(s)
            {wa?.lastRunResult?.reason ? ` (${wa.lastRunResult.reason})` : ''}
          </div>
          <div className="row gap-8 wrap">
            <Btn
              size="xs"
              variant="primary"
              icon={<Check size={13} />}
              disabled={busy}
              onClick={() =>
                withBusy(async () => {
                  const res = await selfTestWhatsApp();
                  notify(
                    res.ok
                      ? `Teste enviado para o próprio número ${formatPhone(res.phone)} — confira no celular`
                      : `O teste falhou: ${res.error ?? 'sem detalhe'}`,
                    res.ok ? 'success' : 'danger',
                  );
                  setWa(await fetchWhatsAppStatus());
                })
              }
            >
              Testar envio para o próprio número
            </Btn>
            <Btn
              size="xs"
              variant="outline"
              icon={<PlayCircle size={13} />}
              disabled={busy}
              onClick={() =>
                withBusy(async () => {
                  const res = await runWhatsAppNow();
                  notify(
                    res.sent ? `${res.sent} mensagem(ns) enviada(s)` : res.reason || 'Nada a enviar agora',
                    res.sent ? 'success' : 'default',
                  );
                  setWa(await fetchWhatsAppStatus());
                })
              }
            >
              Rodar lembretes agora
            </Btn>
            <Btn
              size="xs"
              variant="outline"
              icon={<Send size={13} />}
              disabled={busy || !me?.phone}
              onClick={() =>
                withBusy(async () => {
                  await testWhatsApp(me?.phone ?? '');
                  notify('Mensagem de teste enviada', 'success');
                })
              }
            >
              Enviar teste para mim
            </Btn>
          </div>
          {!me?.phone && (
            <div className="tiny" style={{ fontWeight: 500 }}>
              Para receber o teste, cadastre seu WhatsApp em Configurações → Minha conta.
            </div>
          )}
        </div>
      )}

      {wa?.lastSend && (
        <div className="tiny mt-12" style={{ fontWeight: 500, lineHeight: 1.6, color: wa.lastSend.ok ? undefined : 'var(--danger)' }}>
          Último envio: {wa.lastSend.ok ? 'ok' : 'falhou'} · {formatPhone(wa.lastSend.phone)} · {relativeTime(wa.lastSend.at)}
          {wa.lastSend.error ? ` — ${wa.lastSend.error}` : ''}
        </div>
      )}

      {wa?.history && (
        <div className="tiny mt-8" style={{ fontWeight: 500 }}>
          Histórico do pareamento: {wa.history.chats} conversa(s) e {wa.history.messages} mensagem(ns) trazidas em{' '}
          {relativeTime(wa.history.at)}.
        </div>
      )}

      {wa?.queue && (
        <div className="row gap-8 wrap mt-16" style={{ fontSize: 12, fontWeight: 600 }}>
          <span className="chip sm">Na fila: {wa.queue.pending + wa.queue.processing}</span>
          <span className="chip sm mint">
            <Check size={12} /> Enviadas (7 dias): {wa.queue.sent}
          </span>
          {wa.queue.failed > 0 && (
            <span className="chip sm" style={{ background: 'var(--danger-soft, #fdecec)', color: 'var(--danger)' }}>
              Falharam: {wa.queue.failed}
            </span>
          )}
        </div>
      )}

      {error && (
        <div className="tiny mt-12" style={{ color: 'var(--danger)' }}>
          {error}
        </div>
      )}
      {wa?.lastError && !error && (
        <div className="tiny mt-12" style={{ color: 'var(--muted)' }}>
          Último aviso do serviço: {wa.lastError}
        </div>
      )}
    </Card>
  );
};
