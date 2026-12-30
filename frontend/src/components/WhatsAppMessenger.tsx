import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCheck,
  Inbox,
  MessageCircle,
  Save,
  Search,
  Send,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react';
import { Avatar, Btn, Card, Chip, Field, Modal, SectionTitle, Switch } from './ui';
import { useApp } from '../lib/store';
import {
  MESSAGE_TEMPLATES,
  appBaseUrl,
  formatPhone,
  isValidPhone,
  renderMessage,
  templateById,
  type MessageTemplateId,
} from '../lib/whatsapp';
import { broadcastWhatsApp, whatsappServiceEnabled, type BroadcastResult } from '../lib/whatsappService';
import { todayISO, uid } from '../lib/utils';

/**
 * Bloco "Enviar mensagem" da aba WhatsApp (e das Integrações).
 *
 * - modelos prontos (boas-vindas, disponibilidade, comunicado) + modelos que a
 *   igreja cria e salva no banco;
 * - texto editável com {nome}, {igreja} e {link}, com prévia igual ao celular;
 * - destinatários: todos os que têm WhatsApp válido ou uma seleção;
 * - envio pela API do serviço (`POST /broadcast`), que enfileira e entrega aos
 *   poucos — nada sai do navegador.
 */
export const WhatsAppMessenger: React.FC<{ title?: string; sub?: string }> = ({
  title = 'Enviar mensagem',
  sub = 'Escolha um modelo ou escreva a sua, e mande para todos ou só para algumas pessoas',
}) => {
  const { db, me, role, notify, saveWhatsAppTemplate, deleteWhatsAppTemplate } = useApp();
  const settings = db.settings;
  const custom = db.whatsAppTemplates ?? [];

  const [activeKey, setActiveKey] = useState<string>('welcome');
  const [text, setText] = useState(() =>
    templateById('welcome').text({
      churchName: settings.name,
      appUrl: appBaseUrl(),
      signature: settings.whatsappSignature,
    }),
  );
  const [mode, setMode] = useState<'all' | 'some'>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [avoidRepeat, setAvoidRepeat] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [result, setResult] = useState<BroadcastResult | null>(null);

  /* ---------------- quem pode receber ---------------- */
  const reachable = useMemo(
    () => db.volunteers.filter((v) => v.status !== 'inactive' && isValidPhone(v.phone)),
    [db.volunteers],
  );
  const withoutPhone = useMemo(
    () => db.volunteers.filter((v) => v.status !== 'inactive' && !isValidPhone(v.phone)),
    [db.volunteers],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q ? reachable.filter((v) => v.name.toLowerCase().includes(q) || v.phone.includes(q)) : reachable;
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [reachable, search]);

  const targets = mode === 'all' ? reachable : reachable.filter((v) => selected.includes(v.id));
  const canSend = whatsappServiceEnabled && role === 'admin' && text.trim().length > 0 && targets.length > 0;

  const builtinKey = MESSAGE_TEMPLATES.some((t) => t.id === activeKey) ? (activeKey as MessageTemplateId) : 'welcome';
  const activeTemplate = templateById(builtinKey);
  const activeCustom = custom.find((t) => `custom:${t.id}` === activeKey);
  const kindLabel = activeCustom ? activeCustom.name : activeTemplate.label;

  const pickBuiltin = (id: MessageTemplateId) => {
    setActiveKey(id);
    setText(
      templateById(id).text({
        churchName: settings.name,
        appUrl: appBaseUrl(),
        signature: settings.whatsappSignature,
      }),
    );
    setResult(null);
  };

  const pickCustom = (id: string, body: string) => {
    setActiveKey(`custom:${id}`);
    setText(body);
    setResult(null);
  };

  const saveTemplate = () => {
    const name = saveName.trim();
    if (!name) {
      notify('Dê um nome ao modelo', 'danger');
      return;
    }
    if (!text.trim()) {
      notify('A mensagem está vazia', 'danger');
      return;
    }
    const now = new Date().toISOString();
    const existing = custom.find((t) => t.name.toLowerCase() === name.toLowerCase());
    const id = existing?.id ?? uid('wtpl');
    saveWhatsAppTemplate({ id, name, text, createdAt: existing?.createdAt ?? now, updatedAt: now });
    setActiveKey(`custom:${id}`);
    setSaveOpen(false);
    setSaveName('');
  };

  const preview = renderMessage(text, {
    name: targets[0]?.name || 'Ana Beatriz',
    churchName: settings.name,
    appUrl: appBaseUrl(),
  });

  const send = async () => {
    setBusy(true);
    try {
      const res = await broadcastWhatsApp({
        text,
        recipients: targets.map((v) => ({ name: v.name, phone: v.phone, volunteerId: v.id })),
        dedupePrefix: avoidRepeat ? `${builtinKey}:${todayISO()}` : undefined,
      });
      setResult(res);
      setConfirmOpen(false);
      const parts = [`${res.queued} mensagem(ns) na fila`];
      if (res.skipped) parts.push(`${res.skipped} já tinham recebido hoje`);
      if (res.invalid.length) parts.push(`${res.invalid.length} telefone(s) inválido(s)`);
      notify(parts.join(' · '), res.queued ? 'success' : 'default');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Falha ao enviar', 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card pad>
      <SectionTitle title={title} sub={sub} />

      {!whatsappServiceEnabled && (
        <div className="au-alert" style={{ background: 'var(--gold-050, #fbf4e4)', color: 'var(--gold-ink, #6b5320)' }}>
          <AlertTriangle size={16} />
          <span>
            Configure o serviço de WhatsApp (VITE_WHATSAPP_SERVICE_URL) para enviar pelo número da igreja. Você já pode
            escrever e conferir a prévia abaixo.
          </span>
        </div>
      )}

      <div className="col gap-14">
        {/* 1. modelos prontos */}
        <div>
          <div className="tiny strong" style={{ marginBottom: 6 }}>
            Modelos prontos
          </div>
          <div className="row gap-8 wrap">
            {MESSAGE_TEMPLATES.map((tpl) => (
              <Btn
                key={tpl.id}
                size="sm"
                variant={activeKey === tpl.id ? 'primary' : 'outline'}
                icon={
                  tpl.id === 'welcome' ? (
                    <UserRound size={14} />
                  ) : tpl.id === 'availability' ? (
                    <MessageCircle size={14} />
                  ) : (
                    <Send size={14} />
                  )
                }
                onClick={() => pickBuiltin(tpl.id)}
              >
                {tpl.label}
              </Btn>
            ))}
          </div>
          <div className="tiny mt-6" style={{ fontWeight: 500 }}>
            {activeTemplate.description}
          </div>
        </div>

        {/* 2. modelos da igreja */}
        <div>
          <div className="row between wrap gap-8">
            <div className="tiny strong">Meus modelos</div>
            <Btn size="xs" variant="ghost" icon={<Save size={13} />} onClick={() => setSaveOpen(true)}>
              Salvar texto como modelo
            </Btn>
          </div>
          <div className="row gap-8 wrap mt-6">
            {custom.map((tpl) => (
              <span key={tpl.id} className="row gap-4" style={{ alignItems: 'center' }}>
                <Btn
                  size="sm"
                  variant={activeKey === `custom:${tpl.id}` ? 'primary' : 'outline'}
                  onClick={() => pickCustom(tpl.id, tpl.text)}
                >
                  {tpl.name}
                </Btn>
                <button
                  className="btn btn-ghost btn-icon btn-xs"
                  title="Excluir modelo"
                  aria-label={`Excluir modelo ${tpl.name}`}
                  onClick={() => {
                    deleteWhatsAppTemplate(tpl.id);
                    if (activeKey === `custom:${tpl.id}`) pickBuiltin('welcome');
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </span>
            ))}
            {!custom.length && (
              <span className="tiny" style={{ fontWeight: 500 }}>
                Nenhum modelo seu ainda — escreva uma mensagem e clique em <strong>Salvar texto como modelo</strong>.
              </span>
            )}
          </div>
        </div>

        {/* 3. texto */}
        <Field
          label={`Texto da mensagem${activeCustom ? ` — ${activeCustom.name}` : ''}`}
          hint="Use {nome} para o primeiro nome de cada pessoa, {igreja} para o nome da igreja e {link} para o endereço do app. *negrito* e _itálico_ funcionam no WhatsApp."
        >
          <textarea
            className="textarea"
            style={{ minHeight: 180, fontSize: 13, lineHeight: 1.6 }}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>

        {/* 4. prévia */}
        <div>
          <div className="row gap-8" style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-2)' }}>
            <CheckCheck size={14} /> Prévia (como chega no celular)
          </div>
          <div
            style={{
              marginTop: 8,
              background: 'var(--mint)',
              color: 'var(--mint-ink)',
              borderRadius: '14px 14px 14px 4px',
              padding: '12px 14px',
              whiteSpace: 'pre-wrap',
              fontSize: 13,
              lineHeight: 1.6,
              maxHeight: 260,
              overflow: 'auto',
            }}
          >
            {preview}
          </div>
        </div>

        {/* 5. destinatários */}
        <div>
          <div className="row between wrap gap-8">
            <div className="row gap-8" style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-2)' }}>
              <Users size={14} /> Para quem enviar
            </div>
            <div className="row gap-6">
              <Btn size="xs" variant={mode === 'all' ? 'primary' : 'outline'} onClick={() => setMode('all')}>
                Todos ({reachable.length})
              </Btn>
              <Btn size="xs" variant={mode === 'some' ? 'primary' : 'outline'} onClick={() => setMode('some')}>
                Escolher pessoas{selected.length ? ` (${selected.length})` : ''}
              </Btn>
            </div>
          </div>

          {mode === 'some' && (
            <div className="mt-12">
              <div className="row gap-8">
                <div className="grow" style={{ position: 'relative' }}>
                  <Search size={14} style={{ position: 'absolute', left: 10, top: 12, color: 'var(--muted)' }} />
                  <input
                    className="input"
                    style={{ paddingLeft: 30 }}
                    placeholder="Buscar por nome ou número"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <Btn size="sm" variant="ghost" onClick={() => setSelected(filtered.map((v) => v.id))}>
                  Marcar todos
                </Btn>
                <Btn size="sm" variant="ghost" onClick={() => setSelected([])}>
                  Limpar
                </Btn>
              </div>
              <div
                className="col gap-2 mt-10"
                style={{ maxHeight: 280, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 12, padding: 6 }}
              >
                {filtered.map((v) => {
                  const on = selected.includes(v.id);
                  return (
                    <label
                      key={v.id}
                      className="row gap-10"
                      style={{
                        padding: '7px 8px',
                        borderRadius: 10,
                        cursor: 'pointer',
                        background: on ? 'var(--mint)' : 'transparent',
                        color: on ? 'var(--mint-ink)' : 'var(--ink)',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={(e) =>
                          setSelected((prev) => (e.target.checked ? [...prev, v.id] : prev.filter((id) => id !== v.id)))
                        }
                      />
                      <Avatar name={v.name} color={v.avatarColor} size={26} />
                      <span className="grow truncate" style={{ fontSize: 12.5, fontWeight: 600 }}>
                        {v.name}
                      </span>
                      <span className="tiny" style={{ fontWeight: 500 }}>
                        {formatPhone(v.phone)}
                      </span>
                    </label>
                  );
                })}
                {!filtered.length && (
                  <div className="tiny" style={{ padding: 10, fontWeight: 500 }}>
                    Ninguém encontrado com WhatsApp cadastrado.
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="mt-12">
            <Switch on={avoidRepeat} onChange={setAvoidRepeat} label="Não repetir hoje para quem já recebeu esta mensagem" />
          </div>

          {!db.volunteers.length && (
            <div className="tiny mt-10" style={{ fontWeight: 500, lineHeight: 1.6, color: 'var(--danger)' }}>
              Nenhum voluntário carregado nesta tela. Vá em Configurações → Dados → Recarregar do banco.
            </div>
          )}
          {withoutPhone.length > 0 && (
            <div className="tiny mt-10" style={{ fontWeight: 500, color: 'var(--muted)', lineHeight: 1.6 }}>
              {withoutPhone.length} pessoa(s) sem WhatsApp cadastrado não entram no envio.{' '}
              <Link to="/app/voluntarios" style={{ color: 'var(--primary)', fontWeight: 700 }}>
                Complete os contatos em Voluntários
              </Link>
              .
            </div>
          )}
        </div>

        {/* 6. envio */}
        <div className="row between wrap gap-10">
          <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.6 }}>
            Saem aos poucos (4–9 s entre cada uma) para o número não ser bloqueado. Se o WhatsApp estiver desconectado,
            as mensagens esperam na fila.
          </div>
          <Btn variant="primary" icon={<Send size={15} />} disabled={!canSend || busy} onClick={() => setConfirmOpen(true)}>
            Enviar para {targets.length} pessoa{targets.length === 1 ? '' : 's'}
          </Btn>
        </div>

        {me && !isValidPhone(me.phone) && (
          <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.6 }}>
            Seu próprio número não está cadastrado.{' '}
            <Link to="/app/configuracoes" style={{ color: 'var(--primary)', fontWeight: 700 }}>
              Salve em Configurações → Minha conta
            </Link>{' '}
            para receber uma cópia de teste.
          </div>
        )}

        {result && (
          <div className="au-alert" style={{ background: 'var(--mint)', color: 'var(--mint-ink)' }}>
            <Inbox size={16} />
            <span>
              {result.queued} mensagem(ns) na fila
              {result.skipped ? ` · ${result.skipped} já tinham recebido hoje` : ''}
              {result.invalid.length ? ` · ${result.invalid.length} telefone(s) inválido(s)` : ''}.
              {result.connected
                ? ' O WhatsApp está conectado: a entrega começa em até 30 segundos.'
                : ' Conecte o WhatsApp para a fila começar a sair.'}
            </span>
          </div>
        )}
      </div>

      {/* salvar como modelo */}
      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Salvar como modelo"
        subtitle="O modelo fica salvo para a igreja e pode ser reutilizado a qualquer momento"
        footer={
          <>
            <Btn variant="ghost" onClick={() => setSaveOpen(false)}>
              Cancelar
            </Btn>
            <Btn variant="primary" icon={<Save size={15} />} onClick={saveTemplate}>
              Salvar modelo
            </Btn>
          </>
        }
      >
        <Field label="Nome do modelo" hint="Ex.: Convite para o ensaio, Aviso de feriado…">
          <input
            className="input"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="Nome do modelo"
          />
        </Field>
        <div className="tiny mt-10" style={{ fontWeight: 500, lineHeight: 1.6 }}>
          Os marcadores <code>{'{nome}'}</code>, <code>{'{igreja}'}</code> e <code>{'{link}'}</code> continuam sendo
          trocados na hora do envio.
        </div>
      </Modal>

      {/* confirmar envio */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirmar envio"
        subtitle={`${kindLabel} · ${targets.length} pessoa(s)`}
        footer={
          <>
            <Btn variant="ghost" onClick={() => setConfirmOpen(false)} disabled={busy}>
              Cancelar
            </Btn>
            <Btn variant="primary" icon={<Send size={15} />} onClick={() => void send()} disabled={busy}>
              {busy ? 'Enviando…' : 'Enviar agora'}
            </Btn>
          </>
        }
      >
        <div className="col gap-12">
          <div className="tiny" style={{ fontWeight: 600 }}>
            Vai para: {targets.slice(0, 6).map((v) => v.name.split(' ')[0]).join(', ')}
            {targets.length > 6 ? ` e mais ${targets.length - 6}` : ''}
          </div>
          <div
            style={{
              background: 'var(--mint)',
              color: 'var(--mint-ink)',
              borderRadius: '14px 14px 14px 4px',
              padding: '12px 14px',
              whiteSpace: 'pre-wrap',
              fontSize: 12.5,
              lineHeight: 1.6,
              maxHeight: 260,
              overflow: 'auto',
            }}
          >
            {preview}
          </div>
          <div className="row gap-8 wrap">
            <Chip size="sm" tone="mint">
              <MessageCircle size={12} /> {targets.length} destinatário(s)
            </Chip>
            {avoidRepeat && (
              <Chip size="sm" tone="outline">
                sem repetir hoje
              </Chip>
            )}
          </div>
          <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.6 }}>
            As mensagens entram na fila e saem uma de cada vez. Você pode fechar esta tela — o serviço continua enviando.
          </div>
        </div>
      </Modal>
    </Card>
  );
};
