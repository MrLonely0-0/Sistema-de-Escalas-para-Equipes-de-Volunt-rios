import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, RefreshCw, Search, Send, TriangleAlert, Users } from 'lucide-react';
import { Avatar, Btn, Card, Chip, SectionTitle } from '../components/ui';
import { useApp } from '../lib/store';
import { formatPhone } from '../lib/whatsapp';
import { relativeTime } from '../lib/utils';
import {
  WhatsAppRequestError,
  fetchWhatsAppChatMessages,
  fetchWhatsAppChats,
  markWhatsAppChatRead,
  sendWhatsAppChat,
  whatsappServiceEnabled,
  type ChatMessage,
  type ChatThread,
} from '../lib/whatsappService';

const timeOf = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/**
 * Espelho das conversas do WhatsApp dentro do app.
 *
 * O worker mantém `chat_threads` (lista) e `chat_messages` (histórico) e o
 * espelho é alimentado de dois jeitos: pelo histórico que o celular envia no
 * pareamento (syncFullHistory) e por tudo o que entra/sai depois disso.
 */
export const WhatsAppChats: React.FC = () => {
  const { db, notify } = useApp();
  const [threads, setThreads] = useState<ChatThread[] | null>(null);
  const [active, setActive] = useState<ChatThread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'groups'>('all');
  const [error, setError] = useState('');
  const [disconnected, setDisconnected] = useState(false);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const volunteerByPhone = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of db.volunteers) {
      const digits = (v.phone || '').replace(/\D/g, '');
      if (digits.length >= 8) map.set(digits.slice(-8), v.name);
    }
    return map;
  }, [db.volunteers]);

  const nameOf = useCallback(
    (thread: ChatThread) => {
      if (thread.is_group) return thread.name || 'Grupo';
      const digits = (thread.phone || '').replace(/\D/g, '');
      return volunteerByPhone.get(digits.slice(-8)) || thread.name || formatPhone(thread.phone);
    },
    [volunteerByPhone],
  );

  const loadThreads = useCallback(async () => {
    if (!whatsappServiceEnabled) return;
    setLoadingList(true);
    try {
      const res = await fetchWhatsAppChats();
      setThreads(res.chats);
      setConnected(Boolean(res.connected));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar as conversas.');
      setThreads([]);
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadMessages = useCallback(async (thread: ChatThread) => {
    try {
      const res = await fetchWhatsAppChatMessages(thread.jid);
      setMessages(res.messages);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar esta conversa.');
      setMessages([]);
    }
  }, []);

  useEffect(() => {
    void loadThreads();
    const timer = setInterval(() => void loadThreads(), 15000);
    return () => clearInterval(timer);
  }, [loadThreads]);

  useEffect(() => {
    if (!active) return;
    void loadMessages(active);
    const timer = setInterval(() => void loadMessages(active), 8000);
    return () => clearInterval(timer);
  }, [active, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const openChat = async (thread: ChatThread) => {
    setActive(thread);
    setMessages(null);
    setDisconnected(false);
    try {
      await markWhatsAppChatRead(thread.jid);
      setThreads((prev) => (prev ?? []).map((t) => (t.jid === thread.jid ? { ...t, unread: 0 } : t)));
    } catch {
      /* contador não é crítico */
    }
  };

  const reply = async () => {
    const body = text.trim();
    if (!body || !active || busy) return;
    setBusy(true);
    try {
      await sendWhatsAppChat({ jid: active.jid, phone: active.phone, text: body });
      setText('');
      setDisconnected(false);
      await loadMessages(active);
      await loadThreads();
    } catch (err) {
      setDisconnected(err instanceof WhatsAppRequestError && err.disconnected);
      notify(err instanceof Error ? err.message : 'Falha ao enviar', 'danger');
    } finally {
      setBusy(false);
    }
  };

  if (!whatsappServiceEnabled) {
    return (
      <Card pad>
        <SectionTitle title="Conversas" sub="O espelho do WhatsApp da igreja aparece aqui" />
        <div className="tiny" style={{ fontWeight: 500 }}>
          Conecte o serviço de WhatsApp (VITE_WHATSAPP_SERVICE_URL) para ver as conversas dentro do app.
        </div>
      </Card>
    );
  }

  const visible = (threads ?? [])
    .filter((t) => (filter === 'unread' ? t.unread > 0 : filter === 'groups' ? t.is_group : true))
    .filter((t) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return nameOf(t).toLowerCase().includes(q) || (t.last_body ?? '').toLowerCase().includes(q) || t.phone.includes(q);
    });

  const unreadTotal = (threads ?? []).reduce((acc, t) => acc + (t.unread ?? 0), 0);

  return (
    <Card pad>
      <SectionTitle
        title="Conversas"
        sub="Espelho do WhatsApp do número conectado — leia e responda sem pegar o celular"
        action={
          <Btn size="xs" variant="ghost" icon={<RefreshCw size={13} />} disabled={loadingList} onClick={() => void loadThreads()}>
            Atualizar
          </Btn>
        }
      />

      {!connected && (
        <div className="au-alert" style={{ background: 'var(--gold-050, #fbf4e4)', color: 'var(--gold-ink, #6b5320)', marginBottom: 10 }}>
          <TriangleAlert size={16} />
          <span>
            O WhatsApp não está conectado. O espelho mostra o que já foi sincronizado; para receber e enviar, leia o QR
            Code na aba <strong>Conexão e mensagens</strong>.
          </span>
        </div>
      )}
      {error && (
        <div className="tiny" style={{ color: 'var(--danger)', fontWeight: 500, lineHeight: 1.6, marginBottom: 10 }}>
          {error}
        </div>
      )}

      <div style={{ minHeight: 380 }}>
        {/* -------------------------- lista -------------------------- */}
        <div style={{ display: active ? 'none' : 'block' }}>
          <div style={{ position: 'relative', marginBottom: 10 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: 12, color: 'var(--muted)' }} />
            <input
              className="input"
              style={{ paddingLeft: 30 }}
              placeholder="Pesquisar conversa"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="row gap-6 wrap" style={{ marginBottom: 10 }}>
            <Btn size="xs" variant={filter === 'all' ? 'primary' : 'outline'} onClick={() => setFilter('all')}>
              Todas
            </Btn>
            <Btn size="xs" variant={filter === 'unread' ? 'primary' : 'outline'} onClick={() => setFilter('unread')}>
              Não lidas{unreadTotal ? ` (${unreadTotal})` : ''}
            </Btn>
            <Btn size="xs" variant={filter === 'groups' ? 'primary' : 'outline'} onClick={() => setFilter('groups')}>
              Grupos
            </Btn>
          </div>

          {threads && !visible.length && !error && (
            <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.7 }}>
              {threads.length
                ? 'Nenhuma conversa com esse filtro.'
                : 'Nada sincronizado ainda. O WhatsApp só entrega o histórico no momento em que você lê o QR Code — reconecte para trazer as conversas e, a partir daí, tudo o que entrar e sair aparece aqui.'}
            </div>
          )}

          <div className="col gap-2" style={{ maxHeight: 430, overflowY: 'auto' }}>
            {visible.map((thread) => (
              <button
                key={thread.jid}
                onClick={() => void openChat(thread)}
                className="row between gap-10"
                style={{
                  width: '100%',
                  textAlign: 'left',
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: '8px 10px',
                  background: thread.unread > 0 ? 'var(--mint)' : 'var(--surface)',
                  color: thread.unread > 0 ? 'var(--mint-ink)' : 'var(--ink)',
                  cursor: 'pointer',
                }}
              >
                <span className="row gap-10" style={{ minWidth: 0 }}>
                  {thread.is_group ? (
                    <span
                      style={{
                        width: 32,
                        height: 32,
                        flex: 'none',
                        borderRadius: 10,
                        display: 'grid',
                        placeItems: 'center',
                        background: 'var(--surface-3)',
                        color: 'var(--ink-2)',
                      }}
                    >
                      <Users size={16} />
                    </span>
                  ) : (
                    <Avatar name={nameOf(thread)} size={32} />
                  )}
                  <span style={{ minWidth: 0 }}>
                    <span className="strong truncate" style={{ fontSize: 12.5, display: 'block' }}>
                      {nameOf(thread)}
                    </span>
                    <span className="tiny truncate" style={{ fontWeight: 500, display: 'block' }}>
                      {thread.last_direction === 'out' ? 'Você: ' : ''}
                      {(thread.last_body ?? '').replace(/\n+/g, ' · ').slice(0, 60)}
                    </span>
                  </span>
                </span>
                <span className="col gap-4" style={{ flex: 'none', alignItems: 'flex-end' }}>
                  <span className="tiny" style={{ fontWeight: 500 }}>
                    {relativeTime(thread.last_at)}
                  </span>
                  {thread.unread > 0 && (
                    <span
                      className="chip sm"
                      style={{ background: 'var(--primary)', color: '#fff', border: 'none', fontWeight: 700 }}
                    >
                      {thread.unread}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* ------------------------ conversa ------------------------ */}
        {active && (
          <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <div className="row between gap-10 wrap" style={{ marginBottom: 10 }}>
              <div className="row gap-10" style={{ minWidth: 0 }}>
                <Btn size="xs" variant="ghost" icon={<ArrowLeft size={14} />} onClick={() => setActive(null)}>
                  Voltar
                </Btn>
                {active.is_group ? <Users size={18} style={{ color: 'var(--ink-2)' }} /> : <Avatar name={nameOf(active)} size={30} />}
                <div style={{ minWidth: 0 }}>
                  <div className="strong truncate" style={{ fontSize: 13.5 }}>
                    {nameOf(active)}
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    {active.is_group ? 'Grupo do WhatsApp' : formatPhone(active.phone)}
                  </div>
                </div>
              </div>
              <div className="row gap-6">
                {active.is_group && (
                  <Chip size="sm" tone="outline">
                    somente leitura
                  </Chip>
                )}
                <Btn size="xs" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => void loadMessages(active)}>
                  Atualizar
                </Btn>
              </div>
            </div>

            <div
              style={{
                background: 'var(--surface-2)',
                border: '1px solid var(--line)',
                borderRadius: 16,
                padding: 12,
                flex: '1 1 auto',
                maxHeight: 360,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {messages?.length === 0 && (
                <div className="tiny" style={{ fontWeight: 500 }}>
                  Nenhuma mensagem guardada nesta conversa.
                </div>
              )}
              {(messages ?? []).map((m) => {
                const mine = m.direction === 'out';
                return (
                  <div key={m.id} style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start' }}>
                    <div
                      style={{
                        maxWidth: '80%',
                        background: mine ? 'var(--mint)' : 'var(--surface)',
                        color: mine ? 'var(--mint-ink)' : 'var(--ink)',
                        border: '1px solid var(--line)',
                        borderRadius: mine ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                        padding: '7px 11px',
                      }}
                    >
                      {m.is_group && !mine && m.author && (
                        <div className="tiny strong" style={{ opacity: 0.8 }}>
                          +{m.author}
                        </div>
                      )}
                      <div style={{ fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{m.body}</div>
                      <div className="tiny" style={{ fontWeight: 500, marginTop: 2, opacity: 0.75, textAlign: 'right' }}>
                        {timeOf(m.created_at)}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {disconnected && (
              <div className="au-alert mt-10" style={{ background: 'var(--gold-050, #fbf4e4)', color: 'var(--gold-ink, #6b5320)' }}>
                <TriangleAlert size={16} />
                <span>WhatsApp desconectado. Leia o QR Code em “Conexão e mensagens” para voltar a enviar.</span>
              </div>
            )}

            {active.is_group ? (
              <div className="tiny mt-10" style={{ fontWeight: 500, lineHeight: 1.6 }}>
                Por enquanto o app só <strong>lê</strong> grupos. Para falar no grupo, use o WhatsApp do aparelho
                pareado.
              </div>
            ) : (
              <>
                <div className="row gap-8 mt-10">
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
                  A resposta sai pelo número da igreja e aparece também no WhatsApp Web do aparelho pareado.
                </div>
              </>
            )}
          </div>
        )}

      </div>
    </Card>
  );
};
