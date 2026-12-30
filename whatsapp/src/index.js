/**
 * MEPB · Voluntários — serviço de WhatsApp Web
 * ---------------------------------------------------------------------------
 * Mantém uma sessão de WhatsApp Web (multi-device) pareada por QR Code e envia
 * os lembretes de escala: um dia antes, no dia e avisos de cancelamento.
 *
 * O app (Configurações → Integrações → WhatsApp) lê o status e mostra o QR.
 * A sessão fica no Supabase (whatsapp_session), então sobrevive a reinícios.
 *
 * Variáveis de ambiente:
 *   SUPABASE_URL                https://xxx.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY   chave service_role (só no servidor!)
 *   SUPABASE_ANON_KEY           usada para validar o login de quem abre o QR
 *   CHURCH_SLUG                 padrão: mepb
 *   CHURCH_ID                   (opcional) uuid da igreja; vence o slug
 *   PORT                        padrão: 3000
 *   REMINDER_INTERVAL_MS        padrão: 60000 (agendador: enfileira as mensagens)
 *   QUEUE_INTERVAL_MS           padrão: 30000 (consumidor da fila)
 *   MAX_ATTEMPTS                padrão: 3 tentativas por mensagem
 *   SEND_JITTER_MIN_MS/MAX_MS   padrão: 4000/9000 (atraso aleatório entre envios)
 *   APP_URL                     URL pública do app (links de confirmar/troca)
 *   WORKER_API_KEY              (opcional) libera x-api-key para chamadas máquina
 *   ALLOWED_ORIGINS             (opcional) domínios do app separados por vírgula.
 *                               Vazio = aceita qualquer origem (o acesso continua
 *                               exigindo token de ADM Master/ADM).
 */
import express from 'express';
import pino from 'pino';
import QRCode from 'qrcode';
import { createClient } from '@supabase/supabase-js';
import { DisconnectReason, fetchLatestBaileysVersion, makeWASocket } from '@whiskeysockets/baileys';

import { useSupabaseAuthState, readMeta, writeMeta } from './auth-state.js';
import { scheduleFromState, sendText } from './reminders.js';
import { drainQueue, queueStats } from './queue.js';
import {
  MAX_RECIPIENTS,
  MAX_TEXT,
  insertBroadcast,
  prepareRecipients,
  sanitizePrefix,
} from './broadcast.js';
import {
  isDirectChat,
  isGroupJid,
  isSupportedChat,
  listMessages,
  listThreads,
  markThreadRead,
  phoneFromJid,
  storeMessage,
  syncHistory,
  updateContactNames,
} from './chat.js';
import { resolveJid } from './queue.js';
import { normalizePhone } from './templates.js';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const PORT = Number(process.env.PORT || 3000);
const CHURCH_SLUG = process.env.CHURCH_SLUG || 'mepb';
const INTERVAL = Number(process.env.REMINDER_INTERVAL_MS || 60000);
const QUEUE_INTERVAL = Number(process.env.QUEUE_INTERVAL_MS || 30000);
/** URL pública do app — usada nos links com token (confirmar / indisponibilidade) */
const APP_URL = (process.env.APP_URL || '').replace(/\/+$/, '');
/** chave opcional para chamadas máquina-a-máquina (CI, cron, suporte) */
const WORKER_API_KEY = process.env.WORKER_API_KEY || '';

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ANON_KEY = process.env.SUPABASE_ANON_KEY || SERVICE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Faltam SUPABASE_URL e/ou SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente.');
  process.exit(1);
}

const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const sbAuth = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });

/* ------------------------------------------------------------------ */
/* estado do serviço                                                   */
/* ------------------------------------------------------------------ */
const state = {
  status: 'starting', // starting | qr | connected | disconnected | error
  qrDataUrl: null,
  phone: null,
  name: null,
  lastError: null,
  hint: null,
  lastRun: null,
  lastRunResult: null,
  startedAt: new Date().toISOString(),
  remindAt: null,
  /** último envio tentado (aparece em /status para diagnosticar) */
  lastSend: null,
  /** resumo do histórico que o celular mandou no pareamento */
  history: null,
};

let sock = null;
let churchId = process.env.CHURCH_ID || null;
let meta = { sent: {}, events: {} };
let reconnecting = false;
/** impede duas sessões ao mesmo tempo (o que derruba o pareamento) */
let starting = false;

/** telefone → id do voluntário (para ligar a conversa ao cadastro) */
let volunteerByPhone = { at: 0, map: new Map() };
const volunteerIdFor = async (phone) => {
  const clean = String(phone ?? '').replace(/\D/g, '');
  if (!clean) return null;
  try {
    if (Date.now() - volunteerByPhone.at > 5 * 60_000) {
      const church = await resolveChurch();
      const { data } = await sb.from('church_state').select('data').eq('church_id', church).maybeSingle();
      const map = new Map();
      for (const v of data?.data?.volunteers ?? []) {
        const digits = String(v.phone ?? '').replace(/\D/g, '');
        if (digits) map.set(digits, v.id);
      }
      volunteerByPhone = { at: Date.now(), map };
    }
    return volunteerByPhone.map.get(clean) ?? volunteerByPhone.map.get(clean.replace(/^55/, '')) ?? null;
  } catch {
    return null;
  }
};

/**
 * Guarda o status no banco (whatsapp_session id='status') para o app conseguir
 * mostrar "conectado/aguardando QR" mesmo quando o worker está dormindo.
 */
const persistStatus = async () => {
  try {
    const church = await resolveChurch();
    await sb.from('whatsapp_session').upsert({
      id: 'status',
      church_id: church,
      data: {
        status: state.status,
        phone: state.phone,
        name: state.name,
        hasQr: Boolean(state.qrDataUrl),
        lastError: state.lastError,
        updatedAt: new Date().toISOString(),
      },
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    logger.debug({ err }, 'não foi possível salvar o status');
  }
};

const resolveChurch = async () => {
  if (churchId) return churchId;
  const { data, error } = await sb.from('churches').select('id').eq('slug', CHURCH_SLUG).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error(`igreja com slug "${CHURCH_SLUG}" não encontrada`);
  churchId = data.id;
  return churchId;
};

/* ------------------------------------------------------------------ */
/* conexão WhatsApp                                                    */
/* ------------------------------------------------------------------ */
const startSocket = async () => {
  if (starting) return;
  starting = true;
  try {
    await startSocketInner();
  } finally {
    starting = false;
  }
};

const startSocketInner = async () => {
  const church = await resolveChurch();
  const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));
  const { state: authState, saveCreds, clear } = await useSupabaseAuthState(sb, church, logger);

  state.status = 'starting';
  state.lastError = null;

  sock = makeWASocket({
    version,
    auth: authState,
    logger: logger.child({ module: 'baileys' }, { level: 'warn' }),
    browser: ['MEPB Voluntários', 'Chrome', '122.0.0'],
    markOnline: false,
    // o celular manda as conversas/contatos no pareamento: é o que enche o
    // espelho de conversas do app
    syncFullHistory: true,
    shouldSyncHistoryMessage: () => true,
  });

  sock.ev.on('creds.update', saveCreds);

  /**
   * Conversas dentro do app: guarda o que entra (e o que sai por este número)
   * em `chat_messages`, para a liderança ler na aba WhatsApp.
   */
  sock.ev.on('messages.upsert', async ({ messages }) => {
    try {
      const church = await resolveChurch();
      for (const message of messages ?? []) {
        const jid = message?.key?.remoteJid;
        if (!isSupportedChat(jid)) continue;
        const volunteerId = isDirectChat(jid) ? await volunteerIdFor(phoneFromJid(jid)) : null;
        await storeMessage({
          sb,
          churchId: church,
          logger,
          message,
          direction: message?.key?.fromMe ? 'out' : 'in',
          volunteerId,
        });
      }
    } catch (err) {
      logger.debug({ err }, 'não foi possível registrar a conversa');
    }
  });

  /** histórico que o celular entrega no pareamento (conversas, contatos, mensagens) */
  sock.ev.on('messaging-history.set', async (payload) => {
    try {
      const church = await resolveChurch();
      const result = await syncHistory({
        sb,
        churchId: church,
        logger,
        chats: payload?.chats ?? [],
        contacts: payload?.contacts ?? [],
        messages: payload?.messages ?? [],
      });
      state.history = { ...result, at: new Date().toISOString() };
      void persistStatus();
    } catch (err) {
      logger.warn({ err }, 'falha no histórico do WhatsApp');
    }
  });

  const onContacts = async (contacts) => {
    try {
      const church = await resolveChurch();
      await updateContactNames({ sb, churchId: church, contacts });
    } catch (err) {
      logger.debug({ err }, 'não foi possível atualizar nomes de contatos');
    }
  };
  sock.ev.on('contacts.upsert', onContacts);
  sock.ev.on('contacts.update', onContacts);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      try {
        state.qrDataUrl = await QRCode.toDataURL(qr, {
          margin: 1,
          width: 320,
          color: { dark: '#042120', light: '#ffffff' },
        });
        state.status = 'qr';
        void persistStatus();
      } catch (err) {
        logger.warn({ err }, 'não foi possível gerar a imagem do QR');
      }
    }

    if (connection === 'open') {
      state.status = 'connected';
      state.qrDataUrl = null;
      const id = sock?.user?.id ?? '';
      state.phone = id.split(':')[0] || null;
      state.name = sock?.user?.name ?? null;
      logger.info({ phone: state.phone }, 'WhatsApp conectado');
      void persistStatus();
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      // 401/403/411 = sessão inválida no celular; 440 = outra sessão assumiu
      // (nesse caso basta reconectar, sem apagar as credenciais)
      const loggedOut =
        code === DisconnectReason.loggedOut || code === 401 || code === 403 || code === 411;
      state.status = loggedOut ? 'disconnected' : 'starting';
      state.qrDataUrl = null;
      state.lastError = lastDisconnect?.error?.message ?? null;
      logger.warn({ code, loggedOut }, 'conexão encerrada');
      void persistStatus();

      if (loggedOut) {
        await clear().catch(() => {});
        meta = { sent: {}, events: {} };
        return;
      }
      if (!reconnecting) {
        reconnecting = true;
        setTimeout(() => {
          reconnecting = false;
          startSocket().catch((err) => {
            state.status = 'error';
            state.lastError = String(err?.message ?? err);
            logger.error({ err }, 'falha ao reconectar');
          });
        }, 3000);
      }
    }
  });
};

/* ------------------------------------------------------------------ */
/* agendador                                                           */
/* ------------------------------------------------------------------ */
const runNow = async (force = false) => {
  try {
    const church = await resolveChurch();
    meta = { ...(await readMeta(sb)), ...meta };
    meta.sent = { ...(await readMeta(sb)).sent, ...(meta.sent ?? {}) };

    // 1) tudo que deveria sair vira linha na fila (idempotente por dedupe_key)
    const scheduled = await scheduleFromState({ sb, churchId: church, meta, logger, appUrl: APP_URL, force });
    await writeMeta(sb, church, meta);

    // 2) a fila só anda se o WhatsApp estiver conectado
    let drained = { sent: 0, failed: 0, retried: 0, reason: 'WhatsApp não está conectado' };
    if (sock && state.status === 'connected') {
      drained = await drainQueue({ sb, sock, logger, limit: 5 });
    }

    const result = {
      queued: scheduled.queued ?? 0,
      skipped: scheduled.skipped ?? 0,
      sent: drained.sent ?? 0,
      failed: drained.failed ?? 0,
      retried: drained.retried ?? 0,
      reason: scheduled.reason ?? drained.reason,
      problems: drained.problems,
    };
    state.lastRun = new Date().toISOString();
    state.lastRunResult = result;
    if (result.queued || result.sent) logger.info({ result }, 'ciclo de WhatsApp');
    return result;
  } catch (err) {
    state.lastError = String(err?.message ?? err);
    logger.error({ err }, 'falha ao rodar o ciclo de WhatsApp');
    return { sent: 0, queued: 0, skipped: 0, error: state.lastError };
  }
};

// agendador (enfileira D-1, no dia, cancelamentos e escala publicada)
setInterval(() => void runNow(false), INTERVAL);

// consumidor da fila — roda com mais frequência e independente do horário
setInterval(async () => {
  if (!sock || state.status !== 'connected') return;
  try {
    const church = await resolveChurch();
    const result = await drainQueue({ sb, sock, logger, limit: 5 });
    if (result.sent || result.failed) {
      state.lastRun = new Date().toISOString();
      state.lastRunResult = result;
      void persistStatus();
    }
    void church;
  } catch (err) {
    logger.warn({ err }, 'falha ao drenar a fila');
  }
}, QUEUE_INTERVAL);

/**
 * Encerra a sessão atual (sem apagar as credenciais). Usado antes de abrir uma
 * nova: manter duas conexões com o mesmo pareamento derruba a sessão.
 */
const closeSocket = async () => {
  if (!sock) return;
  try {
    sock.ev?.removeAllListeners?.('messages.upsert');
    sock.end?.(undefined);
  } catch {
    /* já estava fechado */
  }
  sock = null;
};

/**
 * Vigia: se o status diz "conectado" mas o socket morreu, ou ficou muito tempo
 * em "starting" sem pareamento, reinicia. É o que mantém a sessão de pé no
 * plano free do Render, onde o serviço dorme e acorda.
 */
let lastWatchdogAt = 0;
setInterval(async () => {
  if (state.status === 'connected' && !sock) {
    logger.warn('status conectado sem socket — reiniciando');
    state.status = 'starting';
    void persistStatus();
    void bootSocket();
    return;
  }
  if (state.status === 'starting' && Date.now() - lastWatchdogAt > 90_000) {
    lastWatchdogAt = Date.now();
    logger.warn('sessão parada em starting — reiniciando');
    void bootSocket();
  }
}, 60_000);

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */
const app = express();
app.disable('x-powered-by');

/* ------------------------------------------------------------------ */
/* CORS — o app roda em outro domínio (Render Static Site)             */
/* ------------------------------------------------------------------ */
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && (ALLOWED_ORIGINS.length === 0 || ALLOWED_ORIGINS.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Api-Key');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

app.use(express.json({ limit: '256kb' }));

const requireAdmin = async (req, res, next) => {
  try {
    // integrações máquina-a-máquina (CI, cron, suporte) usam a chave do worker
    const apiKey = req.headers['x-api-key'] ?? '';
    if (WORKER_API_KEY && apiKey && apiKey === WORKER_API_KEY) {
      req.user = { machine: true };
      return next();
    }

    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'token ausente' });
    const { data, error } = await sbAuth.auth.getUser(token);
    if (error || !data?.user) return res.status(401).json({ error: 'sessão inválida' });
    const church = await resolveChurch();
    const { data: membership } = await sb
      .from('memberships')
      .select('role')
      .eq('user_id', data.user.id)
      .eq('church_id', church)
      .maybeSingle();
    if (!membership || !['master', 'admin'].includes(membership.role)) {
      return res.status(403).json({ error: 'apenas ADM Master ou ADM pode usar a integração' });
    }
    req.user = data.user;
    next();
  } catch (err) {
    res.status(500).json({ error: String(err?.message ?? err) });
  }
};

app.get('/', (_req, res) => {
  res.type('html').send(
    `<h1>MEPB · WhatsApp</h1><p>Status: <b>${state.status}</b></p><p>Use <code>/status</code> com o token do app.</p>`,
  );
});

app.get('/health', (_req, res) =>
  res.json({
    ok: true,
    status: state.status,
    // motivo legível para diagnosticar sem abrir os logs (nunca inclui chaves)
    lastError: state.lastError,
    hint: state.hint ?? null,
    churchSlug: CHURCH_SLUG,
    supabaseHost: (() => {
      try {
        return new URL(SUPABASE_URL).host;
      } catch {
        return 'URL inválida';
      }
    })(),
    version: 2,
  }),
);

app.get('/status', requireAdmin, async (_req, res) => {
  let settings = null;
  try {
    const church = await resolveChurch();
    const { data } = await sb.from('church_state').select('data').eq('church_id', church).maybeSingle();
    const s = data?.data?.settings;
    if (s) {
      settings = {
        autoRemind: s.autoRemind ?? true,
        remindOnEventDay: s.remindOnEventDay ?? true,
        remindTime: s.remindTime ?? '09:00',
      };
    }
  } catch {
    /* sem estado ainda */
  }
  const church = await resolveChurch().catch(() => null);
  const queue = church ? await queueStats({ sb, churchId: church }) : null;

  res.json({
    status: state.status,
    connected: state.status === 'connected',
    queue,
    qr: state.qrDataUrl,
    phone: state.phone,
    name: state.name,
    lastError: state.lastError,
    lastRun: state.lastRun,
    lastRunResult: state.lastRunResult,
    lastSend: state.lastSend,
    history: state.history,
    settings,
  });
});

app.post('/logout', requireAdmin, async (_req, res) => {
  try {
    if (sock) await sock.logout().catch(() => {});
    await sb.from('whatsapp_session').delete().eq('id', 'auth');
    state.status = 'disconnected';
    state.phone = null;
    state.qrDataUrl = null;
    meta = { sent: {}, events: {} };
    setTimeout(() => void startSocket().catch(() => {}), 1000);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err?.message ?? err) });
  }
});

app.post('/connect', requireAdmin, async (_req, res) => {
  try {
    if (state.status === 'connected') {
      return res.json({ ok: true, status: state.status, alreadyConnected: true });
    }
    // uma sessão só: duas ao mesmo tempo invalidam o pareamento no celular
    await closeSocket();
    state.status = 'starting';
    state.qrDataUrl = null;
    state.lastError = null;
    state.hint = null;
    await startSocket();
    void persistStatus();
    res.json({ ok: true, status: state.status });
  } catch (err) {
    const { lastError, hint } = diagnose(err);
    state.status = 'error';
    state.lastError = lastError;
    state.hint = hint;
    res.status(500).json({ error: lastError, hint });
  }
});

app.get('/queue', requireAdmin, async (_req, res) => {
  try {
    const church = await resolveChurch();
    res.json(await queueStats({ sb, churchId: church }));
  } catch (err) {
    res.status(500).json({ error: String(err?.message ?? err) });
  }
});

/**
 * Envio em massa (boas-vindas, pedido de disponibilidade, comunicado).
 * Não envia na hora: grava na fila e o consumidor manda com atraso aleatório.
 * Body: { text, recipients: [{ name, phone, volunteerId }], dedupePrefix? }
 */
app.post('/broadcast', requireAdmin, async (req, res) => {
  try {
    const body = req.body ?? {};
    const text = String(body.text ?? '').trim();
    const recipients = Array.isArray(body.recipients) ? body.recipients : [];

    const hasOwnText = recipients.some((r) => String(r?.text ?? '').trim());
    if (!text && !hasOwnText) return res.status(400).json({ error: 'Escreva a mensagem antes de enviar.' });
    if (text.length > MAX_TEXT) return res.status(400).json({ error: `Mensagem muito longa (máx. ${MAX_TEXT} caracteres).` });
    if (!recipients.length) return res.status(400).json({ error: 'Selecione pelo menos uma pessoa.' });
    if (recipients.length > MAX_RECIPIENTS) {
      return res.status(400).json({ error: `No máximo ${MAX_RECIPIENTS} pessoas por envio.` });
    }

    const church = await resolveChurch();
    const { data: churchRow } = await sb.from('churches').select('name').eq('id', church).maybeSingle();
    const churchName = churchRow?.name ?? CHURCH_SLUG;

    const { rows, invalid } = prepareRecipients({
      recipients,
      text,
      churchName,
      appUrl: APP_URL,
      dedupePrefix: sanitizePrefix(body.dedupePrefix),
    });

    if (!rows.length) {
      return res.status(400).json({
        error: 'Nenhum telefone válido na seleção. Confira o WhatsApp das pessoas em Voluntários.',
        invalid,
      });
    }

    const { queued, skipped } = await insertBroadcast({ sb, churchId: church, rows, logger });
    logger.info({ queued, skipped, invalid: invalid.length }, 'envio em massa');
    res.json({
      ok: true,
      queued,
      skipped,
      invalid,
      connected: state.status === 'connected',
    });
  } catch (err) {
    logger.error({ err }, 'falha no envio em massa');
    res.status(500).json({ error: String(err?.message ?? err) });
  }
});

/**
 * Envia uma mensagem para UMA pessoa (botão "Cobrar", aviso de aprovação etc.).
 * Se o WhatsApp está conectado, sai na hora; se falhar ou estiver desconectado,
 * entra na fila e o consumidor tenta de novo (até MAX_ATTEMPTS).
 * Body: { text, phone, name?, volunteerId? }
 */
app.post('/send', requireAdmin, async (req, res) => {
  try {
    const body = req.body ?? {};
    const text = String(body.text ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    if (!text) return res.status(400).json({ error: 'Escreva a mensagem antes de enviar.' });
    if (!phone) return res.status(400).json({ error: 'Informe o telefone de quem vai receber.' });
    if (text.length > MAX_TEXT) return res.status(400).json({ error: `Mensagem muito longa (máx. ${MAX_TEXT} caracteres).` });

    const church = await resolveChurch();
    const { data: churchRow } = await sb.from('churches').select('name').eq('id', church).maybeSingle();
    const churchName = churchRow?.name ?? CHURCH_SLUG;

    const { rows, invalid } = prepareRecipients({
      recipients: [{ name: body.name, phone, volunteerId: body.volunteerId, text }],
      text,
      churchName,
      appUrl: APP_URL,
    });
    if (!rows.length) {
      return res.status(400).json({ error: invalid[0]?.reason === 'mensagem vazia' ? 'Mensagem vazia.' : 'Telefone inválido — use DDD + número.', invalid });
    }
    const row = rows[0];

    if (!sock || state.status !== 'connected') {
      return res.status(409).json({
        error: 'O WhatsApp da igreja está desconectado. Abra a aba WhatsApp, leia o QR Code e tente de novo.',
        disconnected: true,
        status: state.status,
      });
    }

    const resolved = await resolveJid({ sock, phone: row.recipient_phone, logger });
    if (!resolved) {
      state.lastSend = { at: new Date().toISOString(), phone: row.recipient_phone, ok: false, error: 'número não tem WhatsApp' };
      return res.status(400).json({
        error: `O número ${row.recipient_phone} não tem WhatsApp. Confira o cadastro da pessoa.`,
      });
    }

    const result = await sendText({
      sb,
      sock,
      churchId: church,
      phone: resolved,
      text: row.message_body,
      volunteerId: row.volunteer_id,
      logger,
      eventTitle: 'Mensagem do app',
    });
    state.lastSend = { at: new Date().toISOString(), phone: resolved, ok: result.ok, error: result.error ?? null };

    if (result.ok) {
      // aparece também na aba Conversas
      await storeMessage({
        sb,
        churchId: church,
        logger,
        volunteerId: row.volunteer_id,
        direction: 'out',
        message: {
          key: { remoteJid: `${resolved}@s.whatsapp.net`, id: result.id ?? null, fromMe: true },
          message: { conversation: row.message_body },
          messageTimestamp: Math.floor(Date.now() / 1000),
        },
      });
      void persistStatus();
      return res.json({ ok: true, sent: 1, queued: 0, channel: 'direct' });
    }

    // falhou no envio direto: fila tenta de novo (até MAX_ATTEMPTS)
    logger.warn({ error: result.error }, 'envio direto falhou — indo para a fila');
    const { queued } = await insertBroadcast({ sb, churchId: church, rows, logger });
    res.json({ ok: true, sent: 0, queued, channel: 'queue', connected: true, error: result.error });
  } catch (err) {
    logger.error({ err }, 'falha ao enviar mensagem única');
    res.status(500).json({ error: String(err?.message ?? err) });
  }
});

/* ------------------------------------------------------------------ */
/* Conversas (aba WhatsApp → Conversas)                                */
/* ------------------------------------------------------------------ */
app.get('/chats', requireAdmin, async (_req, res) => {
  try {
    const church = await resolveChurch();
    res.json({
      chats: await listThreads({ sb, churchId: church }),
      connected: state.status === 'connected',
      history: state.history,
    });
  } catch (err) {
    res.status(500).json({ error: String(err?.message ?? err) });
  }
});

/** abrir a conversa zera o "não lidas" */
app.post('/chats/read', requireAdmin, async (req, res) => {
  try {
    const jid = String(req.body?.jid ?? '');
    if (!isSupportedChat(jid)) return res.status(400).json({ error: 'conversa inválida' });
    const church = await resolveChurch();
    res.json(await markThreadRead({ sb, churchId: church, jid }));
  } catch (err) {
    res.status(500).json({ error: String(err?.message ?? err) });
  }
});

app.get('/chats/messages', requireAdmin, async (req, res) => {
  try {
    const jid = String(req.query.jid ?? '');
    if (!isSupportedChat(jid)) return res.status(400).json({ error: 'conversa inválida' });
    const church = await resolveChurch();
    res.json({ messages: await listMessages({ sb, churchId: church, jid }) });
  } catch (err) {
    res.status(500).json({ error: String(err?.message ?? err) });
  }
});

app.post('/chats/send', requireAdmin, async (req, res) => {
  try {
    const body = req.body ?? {};
    const text = String(body.text ?? '').trim();
    const jid = String(body.jid ?? '');
    const phone = normalizePhone(body.phone || phoneFromJid(jid));
    if (!text) return res.status(400).json({ error: 'Escreva a mensagem antes de enviar.' });
    if (isGroupJid(jid)) {
      return res.status(400).json({ error: 'Por enquanto o app só responde conversas individuais, não grupos.' });
    }
    if (!phone) return res.status(400).json({ error: 'Conversa sem telefone.' });
    if (!sock || state.status !== 'connected') {
      return res.status(409).json({
        error: 'O WhatsApp da igreja está desconectado. Leia o QR Code na aba WhatsApp para voltar a enviar.',
        disconnected: true,
      });
    }

    const church = await resolveChurch();
    // confere no WhatsApp o número certo (o 9º dígito brasileiro é a causa nº 1
    // de mensagem que "sai" e não chega)
    const resolved = await resolveJid({ sock, phone, logger });
    if (!resolved) {
      state.lastSend = { at: new Date().toISOString(), phone, ok: false, error: 'número não tem WhatsApp' };
      return res.status(400).json({ error: `O número ${phone} não tem WhatsApp. Confira o cadastro da pessoa.` });
    }

    const volunteerId = await volunteerIdFor(resolved);
    const result = await sendText({
      sb,
      sock,
      churchId: church,
      phone: resolved,
      text,
      volunteerId,
      logger,
      eventTitle: 'Conversa pelo app',
    });
    state.lastSend = { at: new Date().toISOString(), phone: resolved, ok: result.ok, error: result.error ?? null };
    if (!result.ok) return res.status(502).json({ error: result.error ?? 'falha ao enviar' });

    const stored = await storeMessage({
      sb,
      churchId: church,
      logger,
      volunteerId,
      direction: 'out',
      message: {
        key: { remoteJid: `${phone}@s.whatsapp.net`, id: result.id ?? null, fromMe: true },
        message: { conversation: text },
        messageTimestamp: Math.floor(Date.now() / 1000),
      },
    });

    res.json({ ok: true, message: stored });
  } catch (err) {
    logger.error({ err }, 'falha ao enviar pela conversa');
    res.status(500).json({ error: String(err?.message ?? err) });
  }
});

const sendTestHandler = async (req, res) => {
  const phone = String(req.body?.phone ?? '');
  if (!phone) return res.status(400).json({ error: 'informe o telefone' });
  if (state.status !== 'connected') return res.status(409).json({ error: 'WhatsApp não está conectado' });
  const church = await resolveChurch();
  const text =
    req.body?.text ||
    'Teste do app MEPB ✅\n\nSe você recebeu esta mensagem, o WhatsApp da igreja está conectado e os lembretes vão sair por aqui.';
  const result = await sendText({ sb, sock, churchId: church, phone, text, logger });
  res.status(result.ok ? 200 : 502).json(result);
};

app.post('/test', requireAdmin, sendTestHandler);
app.post('/send-test', requireAdmin, sendTestHandler);

/**
 * Teste de verdade: manda uma mensagem para o próprio número conectado.
 * Serve para separar "o app não envia" de "o número de destino está errado".
 */
app.post('/self-test', requireAdmin, async (_req, res) => {
  try {
    if (!sock || state.status !== 'connected') {
      return res.status(409).json({ error: 'WhatsApp desconectado — leia o QR Code primeiro.', disconnected: true });
    }
    const me = state.phone;
    if (!me) return res.status(409).json({ error: 'O número conectado ainda não foi identificado. Tente de novo em alguns segundos.' });

    const church = await resolveChurch();
    const text =
      'Teste do app MEPB ✅\n\nSe esta mensagem chegou no próprio número da igreja, o envio pelo app está funcionando.\n\n_Este teste foi disparado pela aba WhatsApp._';
    const result = await sendText({ sb, sock, churchId: church, phone: me, text, logger, eventTitle: 'Teste' });
    state.lastSend = { at: new Date().toISOString(), phone: me, ok: result.ok, error: result.error ?? null };
    res.status(result.ok ? 200 : 502).json({ ok: result.ok, phone: me, error: result.error ?? null });
  } catch (err) {
    res.status(500).json({ error: String(err?.message ?? err) });
  }
});

app.post('/run', requireAdmin, async (_req, res) => {
  const result = await runNow(true);
  res.json(result);
});

app.use((err, _req, res, _next) => {
  logger.error({ err }, 'erro não tratado');
  res.status(500).json({ error: String(err?.message ?? err) });
});

/**
 * Traduz o erro técnico em algo acionável (aparece em /health e nos logs).
 */
const diagnose = (err) => {
  // o undici embrulha o DNS em AggregateError — junta tudo para poder casar o motivo
  // supabase-js devolve um objeto simples { message, details, hint, code } —
  // o DNS real vem em `details`, não em `cause`
  const parts = [String(err?.message ?? err), String(err?.details ?? ''), String(err?.hint ?? '')];
  const collect = (e, depth = 0) => {
    if (!e || depth > 2) return;
    if (e.code) parts.push(String(e.code));
    if (e.message) parts.push(String(e.message));
    if (e.details) parts.push(String(e.details));
    if (e.hint) parts.push(String(e.hint));
    if (Array.isArray(e.errors)) e.errors.forEach((inner) => collect(inner, depth + 1));
    if (e.cause) collect(e.cause, depth + 1);
  };
  collect(err?.cause);
  collect(err);

  const text = parts.join(' ').toLowerCase();
  const raw = parts[0];
  const code = parts.find((p) => /^(E[A-Z_]+|ENOTFOUND|EAI_AGAIN)$/.test(p)) ?? '';

  if (text.includes('enotfound') || text.includes('eai_again')) {
    return {
      lastError: `${raw} · ${code || 'ENOTFOUND'}`,
      hint: `O endereço "${new URL(SUPABASE_URL).host}" não existe no DNS. Copie o Project URL de novo no Supabase (Connect → Project URL) — um caractere errado basta.`,
    };
  }
  if (text.includes('igreja com slug')) {
    return { lastError: raw, hint: 'A igreja não existe no banco: rode o 01-supabase-setup.sql no SQL Editor ou confira CHURCH_SLUG.' };
  }
  if (text.includes('invalid api key') || text.includes('401') || text.includes('jwt')) {
    return { lastError: raw, hint: 'Chave recusada pelo Supabase: confira SUPABASE_SERVICE_ROLE_KEY (a secret nova, não a publishable).' };
  }
  if (text.includes('fetch failed') || text.includes('econnrefused') || text.includes('timeout') || text.includes('econnreset')) {
    return {
      lastError: `${raw}${code ? ` · ${code}` : ''}`,
      hint: 'Não foi possível falar com o Supabase. Verifique SUPABASE_URL e se o projeto não está pausado (Settings → General).',
    };
  }
  return { lastError: raw, hint: 'Veja os logs do serviço no Render para o detalhe completo.' };
};

/**
 * Sobe a sessão e, se falhar (Supabase fora do ar, variável errada, slug
 * inexistente), tenta de novo a cada minuto em vez de ficar parado em "error".
 * Isso resolve sozinho quando a igreja roda o SQL que faltava ou corrige uma env.
 */
const bootSocket = async (attempt = 1) => {
  try {
    await startSocket();
  } catch (err) {
    const { lastError, hint } = diagnose(err);
    state.status = 'error';
    state.lastError = lastError;
    state.hint = hint;
    logger.error({ err, hint, attempt }, 'falha ao iniciar a sessão do WhatsApp');
    const delay = Math.min(60_000 * attempt, 5 * 60_000);
    setTimeout(() => void bootSocket(attempt + 1), delay);
  }
};

app.listen(PORT, '0.0.0.0', () => {
  logger.info({ port: PORT }, 'serviço de WhatsApp no ar');
  void bootSocket();
});
