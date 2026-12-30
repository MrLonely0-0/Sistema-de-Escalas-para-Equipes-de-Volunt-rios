import React, { useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, PlugZap, Send, TriangleAlert } from 'lucide-react';
import { Avatar, Btn, Chip, Modal } from './ui';
import { useApp } from '../lib/store';
import { formatPhone, isValidPhone, openWhatsApp, waLink } from '../lib/whatsapp';
import { deliverWhatsApp, deliverWhatsAppBatch } from '../lib/whatsappDelivery';
import { whatsappServiceEnabled } from '../lib/whatsappService';

export interface WaRecipient {
  id: string;
  name: string;
  phone?: string;
  detail?: string;
  /** Mensagem específica; se ausente usa a mensagem padrão do sheet. */
  message?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  recipients: WaRecipient[];
  message: string;
  /** Texto do botão principal de cada linha. */
  actionLabel?: string;
  emptyLabel?: string;
}

/**
 * Lista de pessoas para avisar.
 *
 * Com o WhatsApp conectado por QR Code, o botão de cada linha (e o "Enviar para
 * todos") manda pela API do serviço — sem abrir aba nenhuma. Sem o serviço, cai
 * no link `wa.me` de sempre. O botão de link continua disponível em cada linha.
 */
export const WhatsAppSheet: React.FC<Props> = ({
  open,
  onClose,
  title,
  subtitle,
  recipients,
  message,
  actionLabel = 'Enviar',
  emptyLabel = 'Nenhum destinatário para esta mensagem.',
}) => {
  const { db, notify } = useApp();
  const [sent, setSent] = useState<Record<string, 'api' | 'queue' | 'link'>>({});
  const [busyId, setBusyId] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const churchNumber = db.settings.whatsappNumber;
  const validRecipients = recipients.filter((r) => isValidPhone(r.phone || ''));

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify('Mensagem copiada', 'success');
    } catch {
      notify('Não foi possível copiar neste navegador', 'danger');
    }
  };

  const send = async (r: WaRecipient) => {
    if (!r.phone) return;
    setBusyId(r.id);
    try {
      const out = await deliverWhatsApp({
        phone: r.phone,
        text: r.message || message,
        name: r.name,
        volunteerId: r.id,
      });
      setSent((prev) => ({ ...prev, [r.id]: out.channel === 'link' ? 'link' : out.channel === 'api' ? 'api' : 'queue' }));
      notify(out.label, out.channel === 'link' ? 'default' : 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Falha ao enviar', 'danger');
    } finally {
      setBusyId('');
    }
  };

  const sendAll = async () => {
    if (!validRecipients.length) return;
    setBulkBusy(true);
    try {
      const res = await deliverWhatsAppBatch({
        text: message,
        recipients: validRecipients.map((r) => ({
          name: r.name,
          phone: r.phone as string,
          volunteerId: r.id,
          text: r.message || message,
        })),
      });
      setSent((prev) => {
        const next = { ...prev };
        for (const r of validRecipients) next[r.id] = 'queue';
        return next;
      });
      const parts = [`${res.queued} mensagem(ns) na fila`];
      if (res.skipped) parts.push(`${res.skipped} já receberam hoje`);
      if (res.invalid.length) parts.push(`${res.invalid.length} número(s) inválido(s)`);
      notify(parts.join(' · '), res.queued ? 'success' : 'default');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Falha ao enviar para todos', 'danger');
    } finally {
      setBulkBusy(false);
    }
  };

  const stateLabel = (id: string) => {
    const state = sent[id];
    if (state === 'api') return 'Enviado';
    if (state === 'queue') return 'Na fila';
    if (state === 'link') return 'Aberto';
    return actionLabel;
  };

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle} wide>
      <div className="row gap-8 wrap" style={{ marginBottom: 14 }}>
        {whatsappServiceEnabled ? (
          <Chip size="sm" tone="mint">
            <PlugZap size={12} /> envio pelo WhatsApp da igreja
          </Chip>
        ) : (
          <Chip size="sm" tone="mint">
            <MessageCircle size={12} /> envio gratuito por link
          </Chip>
        )}
        <Chip size="sm" tone="outline">
          {db.settings.whatsappMode === 'cloud' ? 'Cloud API' : 'wa.me'}
        </Chip>
        {churchNumber ? (
          <Chip size="sm" tone="outline">
            igreja: {formatPhone(churchNumber)}
          </Chip>
        ) : (
          <Chip size="sm" tone="gold">
            <TriangleAlert size={12} /> número da igreja não configurado
          </Chip>
        )}
        {whatsappServiceEnabled && validRecipients.length > 1 && (
          <Btn
            size="xs"
            variant="primary"
            icon={<Send size={13} />}
            disabled={bulkBusy}
            onClick={() => void sendAll()}
            style={{ marginLeft: 'auto' }}
          >
            {bulkBusy ? 'Enviando…' : `Enviar para todos (${validRecipients.length})`}
          </Btn>
        )}
      </div>

      <div
        style={{
          background: 'var(--surface-2)',
          border: '1px solid var(--line)',
          borderRadius: 16,
          padding: 14,
          marginBottom: 16,
        }}
      >
        <div className="tiny strong" style={{ marginBottom: 6, color: 'var(--ink-2)' }}>
          Mensagem
        </div>
        <p className="sub" style={{ fontSize: 12.5, whiteSpace: 'pre-wrap', lineHeight: 1.6, margin: 0 }}>
          {message}
        </p>
        <div className="row gap-8 mt-12">
          <Btn size="xs" variant="outline" icon={<Copy size={13} />} onClick={() => copy(message)}>
            Copiar
          </Btn>
          <Btn
            size="xs"
            variant="ghost"
            icon={<ExternalLink size={13} />}
            onClick={() =>
              openWhatsApp(
                churchNumber || recipients.find((r) => isValidPhone(r.phone || ''))?.phone || '',
                message,
              )
            }
            disabled={!churchNumber && !recipients.some((r) => isValidPhone(r.phone || ''))}
          >
            Abrir no WhatsApp do aparelho
          </Btn>
        </div>
      </div>

      {recipients.length === 0 ? (
        <p className="sub" style={{ fontSize: 13 }}>
          {emptyLabel}
        </p>
      ) : (
        <div className="col gap-8" style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 320, overflowY: 'auto' }}>
          {recipients.map((r) => {
            const valid = isValidPhone(r.phone || '');
            const state = sent[r.id];
            return (
              <div
                key={r.id}
                className="row between gap-12"
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: 14,
                  padding: '10px 12px',
                  background: 'var(--surface)',
                }}
              >
                <div className="row gap-10" style={{ minWidth: 0 }}>
                  <Avatar name={r.name} size={32} />
                  <div style={{ minWidth: 0 }}>
                    <div className="strong truncate" style={{ fontSize: 13 }}>
                      {r.name}
                    </div>
                    <div className="tiny truncate" style={{ fontWeight: 500 }}>
                      {valid ? formatPhone(r.phone!) : 'sem WhatsApp cadastrado'}
                      {r.detail ? ` · ${r.detail}` : ''}
                    </div>
                  </div>
                </div>
                <div className="row gap-6" style={{ flex: 'none' }}>
                  <Btn
                    size="xs"
                    variant="ghost"
                    icon={state ? <Check size={13} /> : <ExternalLink size={13} />}
                    title="Abrir no WhatsApp deste aparelho"
                    disabled={!valid}
                    onClick={() => {
                      openWhatsApp(r.phone as string, r.message || message);
                      setSent((prev) => ({ ...prev, [r.id]: 'link' }));
                    }}
                  />
                  <Btn
                    size="sm"
                    variant={state ? 'outline' : 'primary'}
                    icon={state ? <Check size={14} /> : <Send size={14} />}
                    disabled={!valid || busyId === r.id}
                    onClick={() => void send(r)}
                  >
                    {busyId === r.id ? 'Enviando…' : stateLabel(r.id)}
                  </Btn>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {whatsappServiceEnabled ? (
        <p className="tiny mt-16" style={{ fontWeight: 500, lineHeight: 1.6 }}>
          O botão principal envia pelo WhatsApp conectado por QR Code: a mensagem sai na hora e, se a conexão cair,
          fica na fila para tentar de novo. O ícone <strong>↗</strong> abre o WhatsApp deste aparelho, se você preferir.
        </p>
      ) : (
        <p className="tiny mt-16" style={{ fontWeight: 500, lineHeight: 1.6 }}>
          Sem o serviço de WhatsApp configurado, cada clique abre o WhatsApp com a mensagem pronta. Para enviar direto
          do app, conecte o número em <strong>Configurações → Integrações</strong>.
        </p>
      )}
      {!churchNumber && (
        <p className="tiny mt-8" style={{ fontWeight: 500, lineHeight: 1.6 }}>
          Cadastre o número oficial da igreja em <strong>Configurações → Automações</strong> para centralizar as
          respostas.
        </p>
      )}
    </Modal>
  );
};

export { waLink };
