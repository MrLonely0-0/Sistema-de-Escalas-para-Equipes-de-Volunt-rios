import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, MessageCircle, RefreshCw, Send, TriangleAlert } from 'lucide-react';
import { Avatar, Btn, Card, Chip, SectionTitle } from './ui';
import { useApp } from '../lib/store';
import { formatPhone } from '../lib/whatsapp';
import { relativeTime } from '../lib/utils';
import {
  fetchWhatsAppChatMessages,
  fetchWhatsAppChats,
  sendWhatsAppChat,
  whatsappServiceEnabled,
  type ChatMessage,
  type ChatSummary,
} from '../lib/whatsappService';

/**
 * Conversas do número da igreja, dentro do app.
 *
 * O worker guarda cada mensagem que entra e que sai em `chat_messages`; aqui a
 * liderança lê e responde sem pegar o celular. O histórico começa a contar a
 * partir do pareamento por QR Code (o WhatsApp Web não entrega conversas
 * antigas).
 */
export const WhatsAppChats: React.FC = () => {
  const { db, notify } = useApp();
  const [chats, setChats] = useState<ChatSummary[] | null>(null);
  const [active, setActive] = useState<ChatSummary | null>(null);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [disconnected, setDisconnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const nameFor = useCallback(
    (chat: ChatSummary) => {
      const byPhone = db.volunteers.find((v) => v.phone && v.phone.replace(/\D/g, '').endsWith(chat.phone.slice(-8)));
      if (byPhone) return byPhone.name;
      if (chat.name) return chat.name;
      return formatPhone(chat.phone);
    },
    [db.volunteers],
  );

  const loadChats = useCallback(async () => {
    if (!whatsappServiceEnabled) return;
    setLoadingList(true);
    try {
      const res = await fetchWhatsAppChats();
      setChats(res.chats);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar as conversas.');
      setChats([]);
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadMessages = useCallback(async (chat: ChatSummary) => {
    try {
      const res = await fetchWhatsAppChatMessages(chat.jid);
      setMessages(res.messages);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar esta conversa.');
      setMessages([]);
    }
  }, []);

  useEffect(() => {
    void loadChats();
    const timer = setInterval(() => void loadChats(), 15000);
    return () => clearInterval(timer);
  }, [loadChats]);

  useEffect(() => {
    if (!active) return;
    void loadMessages(active);
    const timer = setInterval(() => void loadMessages(active), 8000);
    return () => clearInterval(timer);
  }, [active, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const reply = async () => {
    const body = text.trim();
    if (!body || !active || busy) return;
    setBusy(true);
    try {
      await sendWhatsAppChat({ jid: active.jid, phone: active.phone, text: body });
      setText('');
      setDisconnected(false);
      await loadMessages(active);
      await loadChats();
    } catch (err) {
      const isDisconnected =
        typeof err === 'object' && err !== null && 'disconnected' in err && Boolean((err as { disconnected: boolean }).disconnected);
      setDisconnected(isDisconnected);
      notify(err instanceof Error ? err.message : 'Falha ao enviar', 'danger');
    } finally {
      setBusy(false);
    }
  };

  if (!whatsappServiceEnabled) {
    return (
      <Card pad>
        <SectionTitle title="Conversas" sub="As mensagens do número da igreja aparecem aqui" />
        <div className="tiny" style={{ fontWeight: 500 }}>
          Conecte o serviço de WhatsApp (VITE_WHATSAPP_SERVICE_URL) para ler as conversas dentro do app.
        </div>
      </Card>
    );
  }

  /* ------------------------- conversa aberta ------------------------- */
  if (active) {
    return (
      <Card pad>
        <div className="row between gap-10 wrap" style={{ marginBottom: 12 }}>
          <div className="row gap-10" style={{ minWidth: 0 }}>
            <Btn size="xs" variant="ghost" icon={<ArrowLeft size={14} />} onClick={() => setActive(null)}>
              Voltar
            </Btn>
            <Avatar name={nameFor(active)} size={30} />
            <div style={{ minWidth: 0 }}>
              <div className="strong truncate" style={{ fontSize: 13.5 }}>
                {nameFor(active)}
              </div>
              <div className="tiny" style={{ fontWeight: 500 }}>
                {formatPhone(active.phone)}
              </div>
            </div>
          </div>
          <Btn size="xs" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => void loadMessages(active)}>
            Atualizar
          </Btn>
        </div>

        <div
          style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--line)',
            borderRadius: 16,
            padding: 12,
            maxHeight: 380,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          {messages?.length === 0 && (
            <div className="tiny" style={{ fontWeight: 500 }}>
              Nenhuma mensagem nesta conversa ainda.
            </div>
          )}
          {(messages ?? []).map((m) => {
            const mine = m.direction === 'out';
            return (
              <div key={m.id} style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start' }}>
                <div
                  style={{
                    maxWidth: '78%',
                    background: mine ? 'var(--mint)' : 'var(--surface)',
                    color: mine ? 'var(--mint-ink)' : 'var(--ink)',
                    border: '1px solid var(--line)',
                    borderRadius: mine ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                    padding: '8px 12px',
                  }}
                >
                  <div style={{ fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{m.body}</div>
                  <div className="tiny" style={{ fontWeight: 500, marginTop: 2, opacity: 0.75 }}>
                    {relativeTime(m.created_at)}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {disconnected && (
          <div className="au-alert mt-12" style={{ background: 'var(--gold-050, #fbf4e4)', color: 'var(--gold-ink, #6b5320)' }}>
            <TriangleAlert size={16} />
            <span>O WhatsApp está desconectado. Leia o QR Code em “Conexão do WhatsApp” para voltar a enviar.</span>
          </div>
        )}

        <div className="row gap-8 mt-12">
          <input
            className="input grow"
            placeholder="Escreva uma resposta…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void reply();
              }
            }}
          />
          <Btn variant="primary" icon={<Send size={15} />} disabled={busy || !text.trim()} onClick={() => void reply()}>
            {busy ? 'Enviando…' : 'Enviar'}
          </Btn>
        </div>
        <div className="tiny mt-8" style={{ fontWeight: 500 }}>
          A resposta sai pelo número da igreja (aparece no WhatsApp Web do celular pareado).
        </div>
      </Card>
    );
  }

  /* ------------------------- lista de conversas ------------------------- */
  return (
    <Card pad>
      <SectionTitle
        title="Conversas"
        sub="O que chegou e o que saiu pelo número da igreja"
        action={
          <Btn size="xs" variant="ghost" icon={<RefreshCw size={13} />} disabled={loadingList} onClick={() => void loadChats()}>
            Atualizar
          </Btn>
        }
      />

      {error && (
        <div className="tiny" style={{ color: 'var(--danger)', fontWeight: 500, lineHeight: 1.6, marginBottom: 8 }}>
          {error}
        </div>
      )}

      {chats && chats.length === 0 && !error && (
        <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.7 }}>
          Nenhuma conversa registrada ainda. A partir do momento em que o WhatsApp está conectado, tudo o que chega e
          sai deste número aparece aqui. (Conversas antigas, de antes do pareamento, o WhatsApp não entrega.)
        </div>
      )}

      <div className="col gap-2">
        {(chats ?? []).map((chat) => (
          <button
            key={chat.jid}
            onClick={() => setActive(chat)}
            className="row between gap-10"
            style={{
              width: '100%',
              textAlign: 'left',
              border: '1px solid var(--line)',
              borderRadius: 12,
              padding: '8px 10px',
              background: 'var(--surface)',
              cursor: 'pointer',
            }}
          >
            <span className="row gap-10" style={{ minWidth: 0 }}>
              <Avatar name={nameFor(chat)} size={30} />
              <span style={{ minWidth: 0 }}>
                <span className="strong truncate" style={{ fontSize: 12.5, display: 'block' }}>
                  {nameFor(chat)}
                </span>
                <span className="tiny truncate" style={{ fontWeight: 500, display: 'block' }}>
                  {chat.lastDirection === 'out' ? 'Você: ' : ''}
                  {chat.lastBody.replace(/\n+/g, ' · ').slice(0, 60)}
                </span>
              </span>
            </span>
            <span className="row gap-6" style={{ flex: 'none' }}>
              <span className="tiny" style={{ fontWeight: 500 }}>
                {relativeTime(chat.lastAt)}
              </span>
              <Chip size="sm" tone="outline">
                <MessageCircle size={11} /> {chat.count}
              </Chip>
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
};
