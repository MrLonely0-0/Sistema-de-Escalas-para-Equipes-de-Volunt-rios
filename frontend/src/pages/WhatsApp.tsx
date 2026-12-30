import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCheck,
  Inbox,
  MessageCircle,
  Search,
  Send,
  ShieldAlert,
  Smartphone,
  UserRound,
  Users,
} from 'lucide-react';
import { useApp } from '../lib/store';
import { Avatar, Btn, Card, Chip, Field, Modal, PageHead, SectionTitle, Switch } from '../components/ui';
import { WhatsAppConnect } from '../components/WhatsAppConnect';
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
import { todayISO } from '../lib/utils';

/**
 * Aba dedicada ao WhatsApp: conexão (QR Code), envio de boas-vindas e
 * comunicados para todos ou para algumas pessoas.
 *
 * O envio não sai do navegador: vai para o serviço em `whatsapp/`, que grava na
 * fila do banco e envia aos poucos (4–9 s entre mensagens, até 3 tentativas).
 */
export const WhatsApp: React.FC = () => {
  const { db, me, role, notify } = useApp();
  const settings = db.settings;

  const [templateId, setTemplateId] = useState<MessageTemplateId>('welcome');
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
    const list = q
      ? reachable.filter((v) => v.name.toLowerCase().includes(q) || v.phone.includes(q))
      : reachable;
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [reachable, search]);

  const targets = mode === 'all' ? reachable : reachable.filter((v) => selected.includes(v.id));
  const canSend = whatsappServiceEnabled && role === 'admin' && text.trim().length > 0 && targets.length > 0;

  const pickTemplate = (id: MessageTemplateId) => {
    setTemplateId(id);
    setText(
      templateById(id).text({
        churchName: settings.name,
        appUrl: appBaseUrl(),
        signature: settings.whatsappSignature,
      }),
    );
    setResult(null);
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
        dedupePrefix: avoidRepeat ? `${templateId}:${todayISO()}` : undefined,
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
    <>
      <PageHead
        eyebrow="Comunicação"
        title="WhatsApp"
        subtitle="Um número conectado por QR Code: lembretes de escala, boas-vindas e comunicados — sem custo por mensagem."
      />

      {role !== 'admin' && (
        <div className="au-alert" style={{ background: 'var(--gold-050, #fbf4e4)', color: 'var(--gold-ink, #6b5320)' }}>
          <ShieldAlert size={16} />
          <span>Apenas o ADM Master ou um administrador pode usar a integração do WhatsApp.</span>
        </div>
      )}

      <div className="grid side mt-20">
        <div className="col gap-16">
          <WhatsAppConnect />

          <Card pad>
            <SectionTitle
              title="Enviar mensagem"
              sub="Escolha o tipo, ajuste o texto e mande para todos ou só para algumas pessoas"
            />

            {!whatsappServiceEnabled && (
              <div className="au-alert" style={{ background: 'var(--gold-050, #fbf4e4)', color: 'var(--gold-ink, #6b5320)' }}>
                <AlertTriangle size={16} />
                <span>
                  Configure o serviço de WhatsApp (VITE_WHATSAPP_SERVICE_URL) para enviar mensagens pelo app. Você já
                  pode escrever e conferir a prévia abaixo.
                </span>
              </div>
            )}
            <div className="col gap-14">
                {/* 1. tipo de mensagem */}
                <div className="row gap-8 wrap">
                  {MESSAGE_TEMPLATES.map((tpl) => (
                    <Btn
                      key={tpl.id}
                      size="sm"
                      variant={templateId === tpl.id ? 'primary' : 'outline'}
                      icon={tpl.id === 'welcome' ? <UserRound size={14} /> : tpl.id === 'availability' ? <MessageCircle size={14} /> : <Send size={14} />}
                      onClick={() => pickTemplate(tpl.id)}
                    >
                      {tpl.label}
                    </Btn>
                  ))}
                </div>
                <div className="tiny" style={{ fontWeight: 500 }}>
                  {templateById(templateId).description}
                </div>

                {/* 2. texto */}
                <Field
                  label="Texto da mensagem"
                  hint="Use {nome} para o primeiro nome de cada pessoa e {igreja} para o nome da igreja. *negrito* e _itálico_ funcionam no WhatsApp."
                >
                  <textarea
                    className="textarea"
                    style={{ minHeight: 180, fontSize: 13, lineHeight: 1.6 }}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                </Field>

                {/* 3. prévia */}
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

                {/* 4. destinatários */}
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
                        <Btn
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelected(filtered.map((v) => v.id))}
                        >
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
                                  setSelected((prev) =>
                                    e.target.checked ? [...prev, v.id] : prev.filter((id) => id !== v.id),
                                  )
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
                    <Switch
                      on={avoidRepeat}
                      onChange={setAvoidRepeat}
                      label="Não repetir hoje para quem já recebeu esta mensagem"
                    />
                  </div>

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

                {/* 5. envio */}
                <div className="row between wrap gap-10">
                  <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.6 }}>
                    Saem aos poucos (4–9 s entre cada uma) para o número não ser bloqueado. Se o WhatsApp estiver
                    desconectado, as mensagens esperam na fila.
                  </div>
                  <Btn
                    variant="primary"
                    icon={<Send size={15} />}
                    disabled={!canSend || busy}
                    onClick={() => setConfirmOpen(true)}
                  >
                    Enviar para {targets.length} pessoa{targets.length === 1 ? '' : 's'}
                  </Btn>
                </div>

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
          </Card>
        </div>

        <div className="col gap-16">
          <Card pad>
            <SectionTitle title="Quem está alcançável" sub="Só entra no envio quem tem WhatsApp válido" />
            <div className="row gap-16">
              <div>
                <div className="stat-value" style={{ fontSize: 24 }}>
                  {reachable.length}
                </div>
                <div className="tiny" style={{ fontWeight: 600 }}>
                  com WhatsApp
                </div>
              </div>
              <div>
                <div className="stat-value" style={{ fontSize: 24, color: withoutPhone.length ? 'var(--danger)' : undefined }}>
                  {withoutPhone.length}
                </div>
                <div className="tiny" style={{ fontWeight: 600 }}>
                  sem número
                </div>
              </div>
            </div>
            <div className="col gap-6 mt-16">
              {withoutPhone.slice(0, 8).map((v) => (
                <div className="row between" key={v.id} style={{ fontSize: 12 }}>
                  <Link to={`/app/voluntarios/${v.id}`} className="row gap-6" style={{ color: 'inherit' }}>
                    <Avatar name={v.name} color={v.avatarColor} size={22} />
                    <span className="strong">{v.name.split(' ').slice(0, 2).join(' ')}</span>
                  </Link>
                  <Chip size="sm" tone="gold">
                    cadastrar
                  </Chip>
                </div>
              ))}
              {withoutPhone.length > 8 && (
                <div className="tiny" style={{ fontWeight: 500 }}>
                  e mais {withoutPhone.length - 8}…
                </div>
              )}
            </div>
            {!isValidPhone(me?.phone ?? '') && (
              <div className="tiny mt-12" style={{ fontWeight: 500, lineHeight: 1.6 }}>
                Seu próprio número não está cadastrado.{' '}
                <Link to="/app/configuracoes" style={{ color: 'var(--primary)', fontWeight: 700 }}>
                  Salve em Configurações → Minha conta
                </Link>
                .
              </div>
            )}
          </Card>

          <Card pad>
            <SectionTitle title="O que já sai sozinho" />
            <div className="col gap-10">
              {[
                ['Escala publicada', 'Aviso com links de confirmar presença e registrar indisponibilidade'],
                ['Lembrete D-1', 'Um dia antes do culto, no horário definido em Configurações'],
                ['No dia do culto', 'Reforço na manhã do evento'],
                ['Culto cancelado', 'Aviso imediato para quem estava escalado'],
              ].map(([t, d]) => (
                <div key={t}>
                  <div className="strong" style={{ fontSize: 12.5 }}>
                    {t}
                  </div>
                  <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.5 }}>
                    {d}
                  </div>
                </div>
              ))}
            </div>
            <div className="row gap-6 mt-12">
              <Smartphone size={13} style={{ color: 'var(--muted)' }} />
              <span className="tiny" style={{ fontWeight: 500 }}>
                Use um número secundário da igreja e mantenha o tom humano.
              </span>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirmar envio"
        subtitle={`${templateById(templateId).label} · ${targets.length} pessoa(s)`}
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
          <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.6 }}>
            As mensagens entram na fila e saem uma de cada vez. Você pode fechar esta tela — o serviço continua
            enviando.
          </div>
        </div>
      </Modal>
    </>
  );
};
