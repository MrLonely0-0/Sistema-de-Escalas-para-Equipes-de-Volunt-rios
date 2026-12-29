import React, { useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Send, TriangleAlert } from 'lucide-react';
import { Avatar, Btn, Chip, Modal } from './ui';
import { useApp } from '../lib/store';
import { formatPhone, isValidPhone, openWhatsApp, waLink } from '../lib/whatsapp';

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
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const churchNumber = db.settings.whatsappNumber;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify('Mensagem copiada', 'success');
    } catch {
      notify('Não foi possível copiar neste navegador', 'danger');
    }
  };

  const send = (r: WaRecipient) => {
    if (!r.phone) return;
    openWhatsApp(r.phone, r.message || message);
    setSent((prev) => ({ ...prev, [r.id]: true }));
  };

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle} wide>
      <div className="row gap-8 wrap" style={{ marginBottom: 14 }}>
        <Chip size="sm" tone="mint">
          <MessageCircle size={12} /> envio gratuito por link
        </Chip>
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
            Abrir conversa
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
                    icon={<Copy size={13} />}
                    onClick={() => copy(r.message || message)}
                    title="Copiar mensagem"
                  />
                  <Btn
                    size="sm"
                    variant={sent[r.id] ? 'outline' : 'primary'}
                    icon={sent[r.id] ? <Check size={14} /> : <Send size={14} />}
                    disabled={!valid}
                    onClick={() => send(r)}
                  >
                    {sent[r.id] ? 'Enviado' : actionLabel}
                  </Btn>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {churchNumber && (
        <p className="tiny mt-16" style={{ fontWeight: 500, lineHeight: 1.6 }}>
          As respostas dos voluntários chegam no número {formatPhone(churchNumber)}. Cada clique abre o WhatsApp com a
          mensagem pronta — nada é disparado automaticamente, então não há risco de bloqueio nem custo.
        </p>
      )}
      {!churchNumber && (
        <p className="tiny mt-16" style={{ fontWeight: 500, lineHeight: 1.6 }}>
          Cadastre o número oficial da igreja em <strong>Configurações → WhatsApp</strong> para centralizar as respostas.
          Os links abaixo já funcionam com o número de cada voluntário.
        </p>
      )}
    </Modal>
  );
};

export { waLink };
