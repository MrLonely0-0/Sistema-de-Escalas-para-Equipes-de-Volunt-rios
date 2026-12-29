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
 *   REMINDER_INTERVAL_MS        padrão: 60000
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
import { runReminders, sendText } from './reminders.js';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const PORT = Number(process.env.PORT || 3000);
const CHURCH_SLUG = process.env.CHURCH_SLUG || 'mepb';
const INTERVAL = Number(process.env.REMINDER_INTERVAL_MS || 60000);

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
  lastRun: null,
  lastRunResult: null,
  startedAt: new Date().toISOString(),
  remindAt: null,
};

let sock = null;
let churchId = process.env.CHURCH_ID || null;
let meta = { sent: {}, events: {} };
let reconnecting = false;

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
    syncFullHistory: false,
  });

  sock.ev.on('creds.update', saveCreds);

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
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = code === DisconnectReason.loggedOut || code === 401;
      state.status = loggedOut ? 'disconnected' : 'starting';
      state.qrDataUrl = null;
      state.lastError = lastDisconnect?.error?.message ?? null;
      logger.warn({ code, loggedOut }, 'conexão encerrada');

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
  if (!sock || state.status !== 'connected') {
    return { sent: 0, skipped: 0, reason: 'WhatsApp não está conectado' };
  }
  try {
    const church = await resolveChurch();
    meta = { ...(await readMeta(sb)), ...meta };
    meta.sent = { ...(await readMeta(sb)).sent, ...(meta.sent ?? {}) };
    const result = await runReminders({ sb, sock, churchId: church, meta, logger, force });
    await writeMeta(sb, church, meta);
    state.lastRun = new Date().toISOString();
    state.lastRunResult = result;
    if (result.sent) logger.info({ result }, 'lembretes enviados');
    return result;
  } catch (err) {
    state.lastError = String(err?.message ?? err);
    logger.error({ err }, 'falha ao rodar lembretes');
    return { sent: 0, skipped: 0, error: state.lastError };
  }
};

setInterval(() => void runNow(false), INTERVAL);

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
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

app.use(express.json({ limit: '256kb' }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const requireAdmin = async (req, res, next) => {
  try {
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

app.get('/health', (_req, res) => res.json({ ok: true, status: state.status }));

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
  res.json({
    status: state.status,
    connected: state.status === 'connected',
    qr: state.qrDataUrl,
    phone: state.phone,
    name: state.name,
    lastError: state.lastError,
    lastRun: state.lastRun,
    lastRunResult: state.lastRunResult,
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

app.post('/test', requireAdmin, async (req, res) => {
  const phone = String(req.body?.phone ?? '');
  if (!phone) return res.status(400).json({ error: 'informe o telefone' });
  if (state.status !== 'connected') return res.status(409).json({ error: 'WhatsApp não está conectado' });
  const church = await resolveChurch();
  const text =
    req.body?.text ||
    'Teste do app MEPB ✅\n\nSe você recebeu esta mensagem, o WhatsApp da igreja está conectado e os lembretes vão sair por aqui.';
  const result = await sendText({ sb, sock, churchId: church, phone, text, logger });
  res.status(result.ok ? 200 : 502).json(result);
});

app.post('/run', requireAdmin, async (_req, res) => {
  const result = await runNow(true);
  res.json(result);
});

app.use((err, _req, res, _next) => {
  logger.error({ err }, 'erro não tratado');
  res.status(500).json({ error: String(err?.message ?? err) });
});

app.listen(PORT, '0.0.0.0', () => {
  logger.info({ port: PORT }, 'serviço de WhatsApp no ar');
  startSocket().catch((err) => {
    state.status = 'error';
    state.lastError = String(err?.message ?? err);
    logger.error({ err }, 'falha ao iniciar a sessão do WhatsApp');
  });
});
