import React, { useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  Check,
  Copy,
  Database,
  FileText,
  KeyRound,
  Laptop,
  MessageCircle,
  Moon,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Sun,
  UserPlus,
  Users,
  Wand2,
  Cloud,
  HardDrive,
  QrCode,
  PlugZap,
  Unplug,
  PlayCircle,
  Download,
  ExternalLink,
} from 'lucide-react';
import { useApp } from '../lib/store';
import { useTheme, type ThemeMode } from '../lib/theme';
import { Avatar, Btn, Card, Chip, Field, Modal, PageHead, SectionTitle, Switch, Tabs } from '../components/ui';
import { downloadFile, relativeTime, toCSV } from '../lib/utils';
import { formatPhone, isValidPhone, messageApproval, openWhatsApp } from '../lib/whatsapp';
import { PhotoPicker } from '../components/PhotoPicker';
import {
  connectWhatsApp,
  disconnectWhatsApp,
  fetchWhatsAppStatus,
  runWhatsAppNow,
  testWhatsApp,
  whatsappServiceEnabled,
  type WhatsAppStatus,
} from '../lib/whatsappService';

export const Settings: React.FC = () => {
  const {
    db,
    me,
    role,
    session,
    cloudMode,
    saveSettings,
    saveTerm,
    resetDemo,
    notify,
    decideAccessRequest,
    resolvePasswordReset,
    changePassword,
  } = useApp();
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const cloudDb = cloudMode;
  const roleName = (id?: string) => db.roles.find((r) => r.id === id)?.name ?? '—';
  const depName = (id?: string) => db.departments.find((d) => d.id === id)?.name ?? '—';

  const exportBackup = () => {
    downloadFile(
      `mepb-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(db, null, 2),
      'application/json;charset=utf-8;',
    );
    notify('Backup completo baixado', 'success');
  };

  const exportVolunteers = () => {
    const rows: (string | number)[][] = [
      ['nome', 'email', 'whatsapp', 'status', 'ministerios', 'funcoes', 'pontos', 'entrou_em'],
      ...db.volunteers.map((v) => [
        v.name,
        v.email,
        v.phone,
        v.status,
        v.departmentIds.map(depName).join(' / '),
        v.roles.map((r) => roleName(r.roleId)).join(' / '),
        v.points,
        v.joinedAt,
      ]),
    ];
    downloadFile(`voluntarios-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(rows));
    notify('Voluntários exportados', 'success');
  };

  const exportSchedules = () => {
    const rows: (string | number)[][] = [
      ['data', 'culto', 'inicio', 'fim', 'ministerio', 'funcao', 'voluntario', 'status'],
      ...db.events.flatMap((e) =>
        e.slots.map((s) => [
          e.date,
          e.title,
          e.startTime,
          e.endTime,
          depName(s.departmentId),
          roleName(s.roleId),
          db.volunteers.find((v) => v.id === s.volunteerId)?.name ?? '',
          s.status,
        ]),
      ),
    ];
    downloadFile(`escalas-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(rows));
    notify('Escalas exportadas', 'success');
  };
  const [tab, setTab] = useState('church');
  const [draft, setDraft] = useState(db.settings);
  const [termDraft, setTermDraft] = useState(db.term);
  const [resetOpen, setResetOpen] = useState(false);
  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' });
  const [pwdError, setPwdError] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [wa, setWa] = useState<WhatsAppStatus | null>(null);
  const [waError, setWaError] = useState('');
  const [waBusy, setWaBusy] = useState(false);

  useEffect(() => {
    if (tab !== 'integracoes' || !whatsappServiceEnabled) return;
    let alive = true;
    const load = async () => {
      try {
        const status = await fetchWhatsAppStatus();
        if (!alive) return;
        setWa(status);
        setWaError('');
      } catch (err) {
        if (!alive) return;
        setWaError(err instanceof Error ? err.message : 'Não foi possível falar com o serviço.');
      }
    };
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [tab]);

  const withBusy = async (action: () => Promise<unknown>) => {
    setWaBusy(true);
    try {
      await action();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Falha na integração', 'danger');
    } finally {
      setWaBusy(false);
    }
  };

  const pendingAccess = db.accessRequests.filter((r) => r.status === 'pending');
  const pendingResets = db.passwordResets.filter((r) => r.status === 'pending');
  const totalPending = pendingAccess.length + pendingResets.length;

  const copyText = async (text: string, message = 'Copiado') => {
    try {
      await navigator.clipboard.writeText(text);
      notify(message, 'success');
    } catch {
      notify('Não foi possível copiar neste navegador', 'danger');
    }
  };

  const save = () => {
    saveSettings(draft);
  };

  return (
    <>
      <PageHead eyebrow="Gestão" title="Configurações" subtitle="Identidade da igreja, automações, termos e integrações.">
        <Btn variant="primary" icon={<Check size={16} />} onClick={save}>
          Salvar alterações
        </Btn>
      </PageHead>

      <Tabs
        tabs={[
          { id: 'church', label: 'Igreja', icon: <Building2 size={15} /> },
          { id: 'automation', label: 'Automações', icon: <Wand2 size={15} /> },
          { id: 'access', label: `Acessos${totalPending ? ` (${totalPending})` : ''}`, icon: <UserPlus size={15} /> },
          { id: 'term', label: 'Termo & LGPD', icon: <FileText size={15} /> },
          { id: 'account', label: 'Minha conta', icon: <Users size={15} /> },
          { id: 'integracoes', label: 'Integrações', icon: <PlugZap size={15} /> },
          { id: 'data', label: 'Dados', icon: <Database size={15} /> },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'church' && (
        <div className="grid side mt-20">
          <Card pad>
            <SectionTitle title="Dados da igreja" sub="Aparecem no app, no formulário público e nas notificações" />
            <div className="col gap-14" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="grid c2" style={{ gap: 12 }}>
                <Field label="Nome da igreja">
                  <input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                </Field>
                <Field label="Cidade / UF">
                  <input className="input" value={draft.city} onChange={(e) => setDraft({ ...draft, city: e.target.value })} />
                </Field>
              </div>
              <Field label="Fuso horário">
                <select className="select" value={draft.timezone} onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}>
                  <option value="America/Recife">America/Recife (BRT)</option>
                  <option value="America/Sao_Paulo">America/Sao_Paulo</option>
                  <option value="America/Manaus">America/Manaus</option>
                  <option value="America/Belem">America/Belem</option>
                </select>
              </Field>
              <Field label="Raio de check-in (metros)" hint="Distância máxima do prédio para validar presença por QR Code">
                <input
                  className="input"
                  type="number"
                  value={draft.checkinRadius}
                  onChange={(e) => setDraft({ ...draft, checkinRadius: Number(e.target.value) })}
                />
              </Field>
              <div className="card pad-sm" style={{ background: 'var(--surface-2)' }}>
                <div className="row gap-8" style={{ fontSize: 12, color: 'var(--ink-2)', fontWeight: 600 }}>
                  <ShieldCheck size={14} /> Identidade visual e domínio próprio ficam disponíveis no plano Catedral.
                </div>
              </div>
            </div>
          </Card>
          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Resumo" />
              <div className="col gap-8">
                {[
                  ['Ministérios', db.departments.length],
                  ['Funções', db.roles.length],
                  ['Voluntários ativos', db.volunteers.filter((v) => v.status === 'active').length],
                  ['Times fechados', db.teams.length],
                  ['Templates de culto', db.templates.length],
                  ['Músicas no banco', db.songs.length],
                ].map(([l, v]) => (
                  <div className="row between" key={l as string} style={{ fontSize: 12.5 }}>
                    <span className="muted">{l}</span>
                    <span className="strong">{v as number}</span>
                  </div>
                ))}
              </div>
            </Card>
            <Card pad style={{ background: 'var(--grad-mesh), var(--surface)' }}>
              <div className="row gap-8 strong" style={{ color: 'var(--primary)', fontSize: 12.5 }}>
                <Smartphone size={15} /> App próprio da igreja
              </div>
              <p className="sub mt-8" style={{ fontSize: 12, lineHeight: 1.55 }}>
                Integre escalas, disponibilidade e repertório no aplicativo institucional da sua igreja via API.
              </p>
              <Btn variant="soft" size="sm" className="mt-12" onClick={() => notify('Chave de API gerada — veja a documentação', 'success')}>
                Gerar chave de API
              </Btn>
            </Card>
          </div>
        </div>
      )}

      {tab === 'automation' && (
        <div className="grid side mt-20">
          <Card pad>
            <SectionTitle title="Comunicação" sub="Como e quando o sistema fala com a equipe" />
            <div className="col gap-16">
              <div className="row between">
                <div>
                  <div className="strong" style={{ fontSize: 13 }}>
                    <MessageCircle size={13} /> WhatsApp oficial
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    Envia escalas, lembretes e pedidos de troca
                  </div>
                </div>
                <Switch on={draft.whatsappEnabled} onChange={(v) => setDraft({ ...draft, whatsappEnabled: v })} />
              </div>
              <div className="grid c2" style={{ gap: 12 }}>
                <Field label="Número oficial (DDI + DDD)" hint="Ex.: 5581999999999 — usado nos links e nas respostas.">
                  <input
                    className="input"
                    inputMode="tel"
                    value={draft.whatsappNumber}
                    onChange={(e) => setDraft({ ...draft, whatsappNumber: e.target.value })}
                    placeholder="5581999999999"
                  />
                </Field>
                <Field label="Assinatura das mensagens">
                  <input
                    className="input"
                    value={draft.whatsappSignature}
                    onChange={(e) => setDraft({ ...draft, whatsappSignature: e.target.value })}
                  />
                </Field>
              </div>
              <Field
                label="Modo de envio"
                hint={
                  draft.whatsappMode === 'link'
                    ? 'Link wa.me: gratuito, abre o WhatsApp com a mensagem pronta. Recomendado para começar.'
                    : 'Cloud API: envio automático pelo servidor (requer número aprovado no Meta Business).'
                }
              >
                <select
                  className="input"
                  value={draft.whatsappMode}
                  onChange={(e) => setDraft({ ...draft, whatsappMode: e.target.value as 'link' | 'cloud' })}
                >
                  <option value="link">Link gratuito (wa.me)</option>
                  <option value="cloud">WhatsApp Cloud API (automático)</option>
                </select>
              </Field>
              <div className="row gap-10 wrap" style={{ alignItems: 'center' }}>
                <Btn
                  size="xs"
                  variant="outline"
                  icon={<Send size={13} />}
                  onClick={() => {
                    const digits = draft.whatsappNumber.replace(/\D/g, '');
                    if (digits.length < 12) {
                      notify('Cadastre o número oficial com DDI + DDD (ex.: 5581999999999)', 'danger');
                      return;
                    }
                    openWhatsApp(
                      digits,
                      `Teste do app MEPB ✅\n\nSe esta mensagem chegou, o número oficial está correto.\n\n_${draft.whatsappSignature}_`,
                    );
                  }}
                >
                  Testar link de envio
                </Btn>
                <span className="tiny" style={{ fontWeight: 500 }}>
                  Grátis: abre o WhatsApp com o texto pronto, sem disparar nada sozinho.
                </span>
              </div>
              <div className="row between">
                <div>
                  <div className="strong" style={{ fontSize: 13 }}>
                    <Bell size={13} /> Push no app
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    Notificações instantâneas no celular
                  </div>
                </div>
                <Switch on={draft.pushEnabled} onChange={(v) => setDraft({ ...draft, pushEnabled: v })} />
              </div>
              <Field label="Lembrete antes do evento" hint={`${draft.reminderHours} horas de antecedência`}>
                <input
                  type="range"
                  min={2}
                  max={72}
                  step={2}
                  value={draft.reminderHours}
                  onChange={(e) => setDraft({ ...draft, reminderHours: Number(e.target.value) })}
                />
              </Field>
              <Field label="Janela de coleta de disponibilidade" hint={`${draft.availabilityWindowDays} dias de antecedência do fim do mês`}>
                <input
                  type="range"
                  min={3}
                  max={20}
                  value={draft.availabilityWindowDays}
                  onChange={(e) => setDraft({ ...draft, availabilityWindowDays: Number(e.target.value) })}
                />
              </Field>
            </div>
          </Card>
          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Escala automática" />
              <Field label="Equilíbrio de carga" hint={`${draft.autoScheduleBalance}% — prioriza distribuir as datas entre a equipe`}>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={draft.autoScheduleBalance}
                  onChange={(e) => setDraft({ ...draft, autoScheduleBalance: Number(e.target.value) })}
                />
              </Field>
              <div className="row between mt-16">
                <div>
                  <div className="strong" style={{ fontSize: 12.5 }}>
                    Exigir aprovação da liderança
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    Cadastros passam pela triagem antes de entrar na escala
                  </div>
                </div>
                <Switch on={draft.requireApproval} onChange={(v) => setDraft({ ...draft, requireApproval: v })} />
              </div>
            </Card>
            <Card pad>
              <SectionTitle title="Prévia das mensagens" />
              <div className="card pad-sm" style={{ background: 'var(--mint)', borderRadius: 14 }}>
                <div className="tiny strong" style={{ color: 'var(--mint-ink)' }}>
                  WhatsApp · lembrete 24h
                </div>
                <p style={{ fontSize: 12, color: 'var(--mint-ink)', lineHeight: 1.6, marginTop: 4, whiteSpace: 'pre-wrap' }}>
                  {'Olá, {nome}! Tudo bem?\n\nVocê está na escala de *{culto}*\n📅 {data} às {hora}\n🎯 Função: {função}\n\nConfirme sua presença no app assim que puder.'}
                </p>
              </div>
              <div className="tiny mt-12" style={{ fontWeight: 500, lineHeight: 1.6 }}>
                {draft.whatsappMode === 'link'
                  ? 'No modo link, cada envio abre o WhatsApp com a mensagem pronta — sem custo, sem servidor e sem risco de bloqueio.'
                  : 'No modo Cloud API as mensagens saem do servidor: a Meta cobra por mensagem entregue (lembrete utility ≈ R$ 0,035). Veja docs/whatsapp.md.'}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'integracoes' && (
        <div className="grid side mt-20">
          <Card pad>
            <SectionTitle
              title="WhatsApp da igreja"
              sub="Conecte um número por QR Code e o app envia os lembretes sozinho — sem custo por mensagem"
            />

            {!whatsappServiceEnabled ? (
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
                  Enquanto isso, o modo link (<code>wa.me</code>) continua funcionando em Automações — gratuito e sem servidor.
                </div>
              </div>
            ) : (
              <div className="col gap-14">
                <div className="row between wrap gap-10">
                  <span
                    className="chip"
                    style={{
                      background:
                        wa?.status === 'connected'
                          ? 'var(--mint)'
                          : wa?.status === 'qr'
                            ? 'var(--gold-050, #fbf4e4)'
                            : 'var(--surface-3)',
                      color:
                        wa?.status === 'connected'
                          ? 'var(--mint-ink)'
                          : wa?.status === 'qr'
                            ? 'var(--gold-ink, #6b5320)'
                            : 'var(--muted)',
                    }}
                  >
                    <Smartphone size={13} />
                    {wa?.status === 'connected'
                      ? `Conectado${wa.phone ? ` · ${formatPhone(wa.phone)}` : ''}`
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
                      disabled={waBusy}
                      onClick={() => withBusy(async () => setWa(await fetchWhatsAppStatus()))}
                    >
                      Atualizar
                    </Btn>
                    {wa?.status !== 'connected' && (
                      <Btn
                        size="xs"
                        variant="primary"
                        icon={<Smartphone size={13} />}
                        disabled={waBusy}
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
                    {wa?.status === 'connected' && (
                      <Btn
                        size="xs"
                        variant="outline"
                        icon={<Unplug size={13} />}
                        disabled={waBusy}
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
                  <div className="col gap-10" style={{ alignItems: 'center' }}>
                    <div
                      style={{
                        background: '#fff',
                        padding: 12,
                        borderRadius: 16,
                        border: '1px solid var(--line)',
                      }}
                    >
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

                {wa?.status === 'connected' && (
                  <div className="col gap-12">
                    <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.65 }}>
                      Última verificação: {wa.lastRun ? relativeTime(wa.lastRun) : 'ainda não rodou'} ·{' '}
                      {wa.lastRunResult?.sent ?? 0} mensagem(ns) enviada(s)
                      {wa.lastRunResult?.reason ? ` (${wa.lastRunResult.reason})` : ''}
                    </div>
                    <div className="row gap-8 wrap">
                      <Btn
                        size="xs"
                        variant="primary"
                        icon={<PlayCircle size={13} />}
                        disabled={waBusy}
                        onClick={() =>
                          withBusy(async () => {
                            const res = await runWhatsAppNow();
                            notify(
                              res.sent ? `${res.sent} lembrete(s) enviado(s)` : res.reason || 'Nada a enviar agora',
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
                        disabled={waBusy || !me?.phone}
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
                  </div>
                )}

                {wa?.queue && (
                  <div className="row gap-8 wrap" style={{ fontSize: 12, fontWeight: 600 }}>
                    <span className="chip sm">Na fila: {wa.queue.pending + wa.queue.processing}</span>
                    <span className="chip sm mint">Enviadas (7 dias): {wa.queue.sent}</span>
                    {wa.queue.failed > 0 && (
                      <span className="chip sm" style={{ background: 'var(--danger-soft, #fdecec)', color: 'var(--danger)' }}>
                        Falharam: {wa.queue.failed}
                      </span>
                    )}
                  </div>
                )}

                {waError && <div className="tiny" style={{ color: 'var(--danger)' }}>{waError}</div>}
                {wa?.lastError && !waError && (
                  <div className="tiny" style={{ color: 'var(--muted)' }}>
                    Último aviso do serviço: {wa.lastError}
                  </div>
                )}
              </div>
            )}
          </Card>

          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Lembretes automáticos" sub="Quando o app fala com quem está escalado" />
              <div className="row between">
                <div>
                  <div className="strong" style={{ fontSize: 13 }}>
                    Enviar lembrete um dia antes
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    Disparado a partir do horário escolhido
                  </div>
                </div>
                <Switch
                  on={draft.autoRemind}
                  onChange={(v) => {
                    const next = { ...draft, autoRemind: v };
                    setDraft(next);
                    saveSettings(next);
                  }}
                />
              </div>
              <div className="row between mt-14">
                <div>
                  <div className="strong" style={{ fontSize: 13 }}>
                    Enviar também no dia do culto
                  </div>
                  <div className="tiny" style={{ fontWeight: 500 }}>
                    Um reforço na manhã do evento
                  </div>
                </div>
                <Switch
                  on={draft.remindOnEventDay}
                  onChange={(v) => {
                    const next = { ...draft, remindOnEventDay: v };
                    setDraft(next);
                    saveSettings(next);
                  }}
                />
              </div>
              <Field label="Horário do envio" hint="Fuso da igreja (America/Recife)">
                <input
                  className="input"
                  type="time"
                  value={draft.remindTime}
                  onChange={(e) => {
                    const next = { ...draft, remindTime: e.target.value };
                    setDraft(next);
                    saveSettings(next);
                  }}
                />
              </Field>
              <div className="tiny mt-12" style={{ fontWeight: 500, lineHeight: 1.6 }}>
                Avisos de <strong>cancelamento</strong> saem na hora em que o culto é cancelado no app.
              </div>
            </Card>

            <Card pad>
              <SectionTitle title="Como funciona" />
              <div className="tiny" style={{ fontWeight: 500, lineHeight: 1.7 }}>
                Este modo usa uma sessão do WhatsApp Web mantida pelo serviço <code>whatsapp/</code> (biblioteca Baileys).
                É <strong>gratuito</strong> e sai do número pareado — mas, por não ser a API oficial da Meta, use um número
                secundário da igreja e mantenha a conversa em tom humano. Para volume alto, a Cloud API oficial
                (<code>docs/whatsapp.md</code>) é o caminho seguro.
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'term' && (
        <div className="grid side mt-20">
          <Card pad>
            <SectionTitle title="Termo de voluntariado" sub={`Versão ${termDraft.version} · atualizado em ${termDraft.updatedAt}`} />
            <Field label="Título">
              <input className="input" value={termDraft.title} onChange={(e) => setTermDraft({ ...termDraft, title: e.target.value })} />
            </Field>
            <div className="grid c2 mt-12" style={{ gap: 12 }}>
              <Field label="Versão">
                <input className="input" value={termDraft.version} onChange={(e) => setTermDraft({ ...termDraft, version: e.target.value })} />
              </Field>
              <Field label="Última atualização">
                <input className="input" type="date" value={termDraft.updatedAt} onChange={(e) => setTermDraft({ ...termDraft, updatedAt: e.target.value })} />
              </Field>
            </div>
            <Field label="Conteúdo" hint="Exibido no formulário público e no app do voluntário">
              <textarea
                className="textarea"
                style={{ minHeight: 300, fontFamily: 'ui-monospace, monospace', fontSize: 12.5, lineHeight: 1.7 }}
                value={termDraft.body}
                onChange={(e) => setTermDraft({ ...termDraft, body: e.target.value })}
              />
            </Field>
            <Btn variant="primary" className="mt-12" icon={<Check size={15} />} onClick={() => saveTerm({ ...termDraft, acceptedCount: db.volunteers.filter((v) => v.termAcceptedAt).length })}>
              Salvar termo
            </Btn>
          </Card>
          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Aceites" />
              <div className="row gap-16">
                <div>
                  <div className="stat-value" style={{ fontSize: 24 }}>
                    {db.volunteers.filter((v) => v.termAcceptedAt).length}
                  </div>
                  <div className="tiny" style={{ fontWeight: 600 }}>
                    aceitaram o termo
                  </div>
                </div>
                <div>
                  <div className="stat-value" style={{ fontSize: 24 }}>
                    {db.volunteers.filter((v) => v.lgpdAcceptedAt).length}
                  </div>
                  <div className="tiny" style={{ fontWeight: 600 }}>
                    consentimento LGPD
                  </div>
                </div>
              </div>
              <div className="col gap-8 mt-16">
                {db.volunteers
                  .filter((v) => v.status !== 'inactive')
                  .slice(0, 8)
                  .map((v) => (
                    <div className="row between" key={v.id} style={{ fontSize: 12 }}>
                      <span className="row gap-6">
                        <Avatar name={v.name} color={v.avatarColor} size={22} />
                        <span className="strong">{v.name.split(' ').slice(0, 2).join(' ')}</span>
                      </span>
                      {v.termAcceptedAt ? (
                        <Chip size="sm" tone="mint">
                          aceito
                        </Chip>
                      ) : (
                        <Chip size="sm" tone="gold">
                          pendente
                        </Chip>
                      )}
                    </div>
                  ))}
              </div>
            </Card>
            <Card pad style={{ background: 'var(--gold)' }}>
              <div className="row gap-8 strong" style={{ color: 'var(--gold-ink)', fontSize: 12.5 }}>
                <ShieldCheck size={15} /> Por que isso importa
              </div>
              <p style={{ color: 'var(--gold-ink)', fontSize: 12, lineHeight: 1.6, marginTop: 6 }}>
                O aceite digital com data e hora protege a instituição contra vínculos trabalhistas indevidos e
                registra o consentimento exigido pela LGPD.
              </p>
            </Card>
          </div>
        </div>
      )}

      {tab === 'account' && (
        <div className="grid side mt-20">
          <Card pad>
            <SectionTitle title="Meu perfil" sub="Seus dados de acesso e liderança" />
            <div className="row gap-16">
              {me ? <PhotoPicker volunteer={me} size={64} /> : <Avatar name="?" size={64} />}
              <div>
                <div className="strong" style={{ fontSize: 16 }}>
                  {me?.name}
                </div>
                <div className="tiny" style={{ fontWeight: 500 }}>
                  {me?.email} · {me?.phone}
                </div>
                <div className="row gap-6 mt-8">
                  <Chip size="sm" tone="lilac">
                    {session?.isMaster ? 'ADM Master' : role === 'admin' ? 'Administrador' : role === 'leader' ? 'Líder' : 'Voluntário'}
                  </Chip>
                  {me?.departmentIds.map((d) => {
                    const dep = db.departments.find((x) => x.id === d);
                    return dep ? (
                      <Chip key={d} size="sm" style={{ background: dep.color + '16', color: dep.color }}>
                        {dep.name}
                      </Chip>
                    ) : null;
                  })}
                </div>
              </div>
            </div>
            <div className="grid c2 mt-20" style={{ gap: 12 }}>
              <Field label="Nome">
                <input className="input" defaultValue={me?.name} />
              </Field>
              <Field label="E-mail">
                <input className="input" defaultValue={me?.email} />
              </Field>
              <Field label="WhatsApp">
                <input className="input" defaultValue={me?.phone} />
              </Field>
              <Field label="Cidade">
                <input className="input" defaultValue={me?.city} />
              </Field>
            </div>
            <Btn variant="primary" className="mt-16" onClick={() => notify('Perfil atualizado', 'success')}>
              Salvar perfil
            </Btn>
          </Card>
          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Permissões" sub="O que cada papel pode fazer" />
              <div className="col gap-10">
                {[
                  ['Administrador', 'Tudo: pessoas, escalas, relatórios e configurações'],
                  ['Líder de ministério', 'Escalas e pessoas do seu ministério, aprovações'],
                  ['Voluntário', 'Sua agenda, disponibilidade, trocas e repertório'],
                ].map(([r, d]) => (
                  <div key={r}>
                    <div className="strong" style={{ fontSize: 12.5 }}>
                      {r}
                    </div>
                    <div className="tiny" style={{ fontWeight: 500 }}>
                      {d}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
            <Card pad>
              <SectionTitle title="Aparência" sub="Vale para este dispositivo" />
              <div className="row gap-6 wrap">
                {(
                  [
                    ['light', 'Claro', <Sun size={14} key="s" />],
                    ['dark', 'Escuro', <Moon size={14} key="m" />],
                    ['system', 'Sistema', <Laptop size={14} key="l" />],
                  ] as [ThemeMode, string, React.ReactNode][]
                ).map(([id, label, icon]) => (
                  <Btn
                    key={id}
                    size="sm"
                    variant={themeMode === id ? 'primary' : 'outline'}
                    icon={icon}
                    onClick={() => setThemeMode(id)}
                  >
                    {label}
                  </Btn>
                ))}
              </div>
              <div className="tiny mt-12" style={{ fontWeight: 500, lineHeight: 1.6 }}>
                O modo escuro segue o sistema por padrão e reduz o brilho em cultos noturnos.
              </div>
            </Card>

            <Card pad>
              <SectionTitle title="Senha de acesso" sub="Troque a senha temporária por uma sua" />
              <div className="col gap-10" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Field label="Senha atual">
                  <input
                    className="input"
                    type="password"
                    autoComplete="current-password"
                    value={pwd.current}
                    onChange={(e) => setPwd({ ...pwd, current: e.target.value })}
                  />
                </Field>
                <div className="grid c2" style={{ gap: 10 }}>
                  <Field label="Nova senha">
                    <input
                      className="input"
                      type="password"
                      autoComplete="new-password"
                      value={pwd.next}
                      onChange={(e) => setPwd({ ...pwd, next: e.target.value })}
                    />
                  </Field>
                  <Field label="Confirmar">
                    <input
                      className="input"
                      type="password"
                      autoComplete="new-password"
                      value={pwd.confirm}
                      onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })}
                    />
                  </Field>
                </div>
                {pwdError && (
                  <span className="tiny" style={{ color: 'var(--danger)', fontWeight: 600 }}>
                    {pwdError}
                  </span>
                )}
                <Btn
                  variant="primary"
                  size="sm"
                  icon={<KeyRound size={14} />}
                  onClick={async () => {
                    setPwdError('');
                    if (pwd.next !== pwd.confirm) {
                      setPwdError('As senhas novas não conferem.');
                      return;
                    }
                    setPwdBusy(true);
                    try {
                      const res = await changePassword(pwd.current, pwd.next);
                      if (!res.ok) setPwdError(res.error || 'Não foi possível alterar.');
                      else setPwd({ current: '', next: '', confirm: '' });
                    } finally {
                      setPwdBusy(false);
                    }
                  }}
                  style={{ alignSelf: 'flex-start' }}
                >
                  Alterar senha
                </Btn>
              </div>
            </Card>

            <Card pad>
              <SectionTitle title="Segurança" />
              <div className="col gap-8">
                <div className="row between" style={{ fontSize: 12.5 }}>
                  <span className="muted">Último acesso</span>
                  <span className="strong">{relativeTime(new Date().toISOString())}</span>
                </div>
                <div className="row between" style={{ fontSize: 12.5 }}>
                  <span className="muted">Sessão neste dispositivo</span>
                  <Chip size="sm" tone="mint">
                    ativa
                  </Chip>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'access' && (
        <div className="grid side mt-20">
          <Card pad>
            <SectionTitle
              title="Solicitações de acesso"
              sub="Pedidos enviados pela tela de login/cadastro"
              action={
                pendingAccess.length ? (
                  <Chip size="sm" tone="gold">{pendingAccess.length} aguardando</Chip>
                ) : undefined
              }
            />
            {pendingAccess.length === 0 && (
              <p className="sub" style={{ fontSize: 12.5 }}>
                Nenhum pedido pendente. Quando alguém solicitar acesso, ele aparece aqui.
              </p>
            )}
            <div className="col gap-12" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {pendingAccess.map((r) => {
                const dep = db.departments.find((d) => d.id === r.departmentId);
                return (
                  <div key={r.id} style={{ border: '1px solid var(--line)', borderRadius: 16, padding: 14 }}>
                    <div className="row between gap-10 wrap">
                      <div className="row gap-10" style={{ minWidth: 0 }}>
                        <Avatar name={r.name} size={36} />
                        <div style={{ minWidth: 0 }}>
                          <div className="strong" style={{ fontSize: 13 }}>
                            {r.name}
                          </div>
                          <div className="tiny" style={{ fontWeight: 500 }}>
                            {r.email} · {formatPhone(r.phone)}
                          </div>
                        </div>
                      </div>
                      <Chip size="sm" tone="outline">
                        {relativeTime(r.createdAt)}
                      </Chip>
                    </div>
                    {r.message && (
                      <p className="sub" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.55 }}>
                        “{r.message}”
                      </p>
                    )}
                    <div className="row between gap-8 wrap mt-12">
                      <div className="row gap-6 wrap">
                        {dep && (
                          <Chip size="sm" style={{ background: dep.color + '16', color: dep.color }}>
                            {dep.name}
                          </Chip>
                        )}
                        {isValidPhone(r.phone) && (
                          <Btn
                            size="xs"
                            variant="ghost"
                            icon={<MessageCircle size={13} />}
                            onClick={() => openWhatsApp(r.phone, messageApproval(r, db.settings))}
                          >
                            Chamar no WhatsApp
                          </Btn>
                        )}
                      </div>
                      <div className="row gap-6">
                        <Btn size="xs" variant="ghost" icon={<Check size={13} />} onClick={() => decideAccessRequest(r.id, 'reject')}>
                          Recusar
                        </Btn>
                        <Btn
                          size="sm"
                          variant="primary"
                          icon={<UserPlus size={14} />}
                          onClick={() => decideAccessRequest(r.id, 'approve', 'volunteer')}
                        >
                          Aprovar acesso
                        </Btn>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {db.accessRequests.some((r) => r.status !== 'pending') && (
              <>
                <div className="eyebrow mt-20" style={{ marginBottom: 8 }}>
                  Histórico
                </div>
                <div className="col gap-8" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {db.accessRequests
                    .filter((r) => r.status !== 'pending')
                    .map((r) => (
                      <div
                        key={r.id}
                        className="row between gap-8 wrap"
                        style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '10px 12px' }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div className="strong truncate" style={{ fontSize: 12.5 }}>
                            {r.name}{' '}
                            <Chip size="sm" tone={r.status === 'approved' ? 'mint' : 'rose'} style={{ marginLeft: 4 }}>
                              {r.status === 'approved' ? 'aprovado' : 'recusado'}
                            </Chip>
                          </div>
                          <div className="tiny" style={{ fontWeight: 500 }}>
                            {r.email}
                          </div>
                        </div>
                        {r.status === 'approved' && r.tempPassword && (
                          <div className="row gap-6">
                            <code
                              style={{
                                fontSize: 11.5,
                                background: 'var(--surface-2)',
                                border: '1px solid var(--line)',
                                borderRadius: 8,
                                padding: '4px 8px',
                              }}
                            >
                              {r.tempPassword}
                            </code>
                            <Btn size="xs" variant="ghost" icon={<Copy size={12} />} onClick={() => copyText(r.tempPassword!, 'Senha copiada')} />
                            {isValidPhone(r.phone) && (
                              <Btn
                                size="xs"
                                variant="outline"
                                icon={<Send size={12} />}
                                onClick={() =>
                                  openWhatsApp(
                                    r.phone,
                                    `${messageApproval(r, db.settings)}\n\n*Senha temporária:* ${r.tempPassword}`,
                                  )
                                }
                              >
                                Enviar
                              </Btn>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </>
            )}
          </Card>

          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Redefinições de senha" sub="Pedidos de “esqueci minha senha”" />
              {pendingResets.length === 0 && db.passwordResets.length === 0 && (
                <p className="sub" style={{ fontSize: 12.5 }}>
                  Nenhum pedido aberto.
                </p>
              )}
              <div className="col gap-8" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {db.passwordResets.slice(0, 6).map((r) => (
                  <div key={r.id} style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '10px 12px' }}>
                    <div className="row between gap-8">
                      <div className="tiny strong truncate" style={{ color: 'var(--ink-2)' }}>
                        {r.email}
                      </div>
                      <Chip size="sm" tone={r.status === 'pending' ? 'gold' : 'mint'}>
                        {r.status === 'pending' ? 'pendente' : 'resolvido'}
                      </Chip>
                    </div>
                    <div className="row between gap-8 mt-8">
                      <span className="tiny" style={{ fontWeight: 500 }}>
                        protocolo {r.token} · {relativeTime(r.requestedAt)}
                      </span>
                      {r.status === 'pending' ? (
                        <Btn size="xs" variant="primary" icon={<KeyRound size={12} />} onClick={() => resolvePasswordReset(r.id)}>
                          Gerar senha
                        </Btn>
                      ) : (
                        r.tempPassword && (
                          <div className="row gap-6">
                            <code
                              style={{
                                fontSize: 11.5,
                                background: 'var(--surface-2)',
                                border: '1px solid var(--line)',
                                borderRadius: 8,
                                padding: '3px 7px',
                              }}
                            >
                              {r.tempPassword}
                            </code>
                            <Btn size="xs" variant="ghost" icon={<Copy size={12} />} onClick={() => copyText(r.tempPassword!, 'Senha copiada')} />
                          </div>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card pad>
              <SectionTitle
                title="Pessoas com acesso"
                sub={
                  cloudMode
                    ? `${db.volunteers.filter((v) => v.status === 'active').length} ativas · senha gerenciada pelo Supabase Auth`
                    : `${db.users.filter((u) => u.active).length} ativas`
                }
              />
              <div className="col gap-8" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(cloudMode
                  ? db.volunteers
                      .filter((v) => v.status === 'active')
                      .map((v) => ({ id: v.id, name: v.name, email: v.email, role: 'volunteer' as const, person: v }))
                  : db.users.map((u) => ({
                      id: u.id,
                      name: db.volunteers.find((v) => v.id === u.volunteerId)?.name || u.email,
                      email: u.email,
                      role: u.role,
                      person: db.volunteers.find((v) => v.id === u.volunteerId),
                    }))
                ).map((row) => (
                  <div className="row between gap-8" key={row.id} style={{ fontSize: 12.5 }}>
                    <div className="row gap-8" style={{ minWidth: 0 }}>
                      <Avatar name={row.name} color={row.person?.avatarColor} photo={row.person?.photo} size={26} />
                      <div style={{ minWidth: 0 }}>
                        <div className="strong truncate">{row.name}</div>
                        <div className="tiny truncate" style={{ fontWeight: 500 }}>
                          {row.email}
                        </div>
                      </div>
                    </div>
                    {!cloudMode && (
                      <Chip size="sm" tone={row.role === 'admin' ? 'primary' : row.role === 'leader' ? 'lilac' : 'outline'}>
                        {row.role === 'admin' ? 'admin' : row.role === 'leader' ? 'líder' : 'voluntário'}
                      </Chip>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'data' && (
        <div className="grid side mt-20">
          <Card pad>
            <SectionTitle
              title="Onde os dados ficam hoje"
              sub={cloudDb ? 'Supabase configurado · nuvem' : 'Este navegador (local) · ainda sem nuvem'}
            />
            <div className="row gap-10" style={{ alignItems: 'center' }}>
              <span
                className="chip"
                style={{
                  background: cloudDb ? 'var(--mint)' : 'var(--surface-3)',
                  color: cloudDb ? 'var(--mint-ink)' : 'var(--muted)',
                }}
              >
                {cloudDb ? <Cloud size={13} /> : <HardDrive size={13} />}
                {cloudDb ? 'Nuvem' : 'Local'}
              </span>
              <span className="tiny" style={{ fontWeight: 500 }}>
                {db.volunteers.length} pessoas · {db.events.length} cultos · {db.departments.length} ministérios
              </span>
            </div>
            <p className="sub mt-12" style={{ fontSize: 12.5, lineHeight: 1.65 }}>
              {cloudDb
                ? 'As variáveis do Supabase estão configuradas nesta build. O passo seguinte é trocar as leituras do store pelas tabelas do Postgres — o roteiro está em docs/banco-e-deploy.md.'
                : 'Enquanto o Supabase não está ligado, tudo o que a equipe cadastra fica no navegador de cada pessoa. Baixe o backup com frequência: ele é o que permite migrar depois sem perder histórico.'}
            </p>
            <div className="row gap-8 wrap mt-16">
              <Btn variant="primary" icon={<Download size={15} />} onClick={exportBackup}>
                Baixar backup completo (JSON)
              </Btn>
              <Btn variant="ghost" icon={<ExternalLink size={14} />} onClick={() => window.open('https://github.com/MrLonely0-0/Sistema-de-Escalas-para-Equipes-de-Volunt-rios/blob/main/docs/banco-e-deploy.md', '_blank')}>
                Como ligar o banco
              </Btn>
            </div>
            <div className="tiny mt-16" style={{ fontWeight: 500, lineHeight: 1.6 }}>
              O mesmo backup JSON serve de base para importar no Postgres. O schema pronto está em{' '}
              <code>db/schema.sql</code> e os dados iniciais da igreja em <code>db/seed.sql</code>.
            </div>
          </Card>

          <div className="col gap-16">
            <Card pad>
              <SectionTitle title="Exportar planilhas" sub="CSV com acentuação, pronto para o Excel" />
              <div className="col gap-8">
                <div className="row between" style={{ fontSize: 12.5 }}>
                  <span className="strong">Pessoas e ministérios</span>
                  <Btn size="xs" variant="outline" onClick={exportVolunteers}>
                    Baixar CSV
                  </Btn>
                </div>
                <div className="row between" style={{ fontSize: 12.5 }}>
                  <span className="strong">Escalas (todas as vagas)</span>
                  <Btn size="xs" variant="outline" onClick={exportSchedules}>
                    Baixar CSV
                  </Btn>
                </div>
                <div className="row between" style={{ fontSize: 12.5 }}>
                  <span className="strong">Relatórios do mês</span>
                  <Btn size="xs" variant="outline" onClick={() => window.location.assign('/app/relatorios')}>
                    Abrir relatórios
                  </Btn>
                </div>
              </div>
            </Card>
            <Card pad>
              <SectionTitle title="Restaurar exemplo" />
              <p className="sub" style={{ fontSize: 12.5, lineHeight: 1.6 }}>
                Recria os dados de exemplo (igreja, pessoas e escalas) do zero. Tudo o que foi cadastrado neste
                navegador será descartado.
              </p>
              <Btn variant="danger" className="mt-12" icon={<RefreshCw size={15} />} onClick={() => setResetOpen(true)}>
                Restaurar dados de exemplo
              </Btn>
            </Card>
          </div>
        </div>
      )}

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Restaurar demonstração?"
        subtitle="Sua igreja fictícia será recriada do zero com os dados originais."
        footer={
          <>
            <Btn variant="ghost" onClick={() => setResetOpen(false)}>
              Cancelar
            </Btn>
            <Btn
              variant="danger"
              onClick={() => {
                resetDemo();
                setResetOpen(false);
              }}
            >
              Restaurar agora
            </Btn>
          </>
        }
      >
        <p className="sub" style={{ fontSize: 13 }}>
          Todas as alterações que você fez (escalas, aprovações, disponibilidade) serão descartadas.
        </p>
      </Modal>

      <div className="row end mt-20">
        <Btn variant="primary" icon={<Check size={16} />} onClick={save}>
          Salvar configurações
        </Btn>
      </div>
    </>
  );
};
