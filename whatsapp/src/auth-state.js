/**
 * Sessão do WhatsApp guardada no Supabase (tabela whatsapp_session).
 *
 * Por que não no disco: no Render (plano free) o sistema de arquivos é
 * efêmero e o serviço dorme. Guardando credenciais e chaves no banco, o
 * celular continua pareado depois de qualquer reinício — sem precisar ler
 * o QR Code de novo.
 */
import { BufferJSON, initAuthCreds } from '@whiskeysockets/baileys';

export const useSupabaseAuthState = async (sb, churchId, logger) => {
  const { data: row } = await sb
    .from('whatsapp_session')
    .select('data')
    .eq('id', 'auth')
    .maybeSingle();

  const stored = row?.data ?? null;
  const creds = stored?.creds
    ? JSON.parse(JSON.stringify(stored.creds), BufferJSON.reviver)
    : initAuthCreds();
  const keys = stored?.keys ?? {};

  let timer = null;
  let saving = false;

  const persist = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(async () => {
      // se já existe um upsert em andamento, tenta de novo em seguida: antes a
      // alteração era descartada e a sessão ficava pela metade (era uma das
      // causas de "desconectou sozinho")
      if (saving) {
        persist();
        return;
      }
      saving = true;
      try {
        const payload = {
          id: 'auth',
          church_id: churchId,
          data: {
            creds: JSON.parse(JSON.stringify(creds, BufferJSON.replacer)),
            keys,
          },
          updated_at: new Date().toISOString(),
        };
        const { error } = await sb.from('whatsapp_session').upsert(payload);
        if (error) logger.warn({ err: error }, 'falha ao salvar a sessão do WhatsApp');
      } finally {
        saving = false;
      }
    }, 500);
  };

  const state = {
    creds,
    keys: {
      get: async (type, ids) => {
        const out = {};
        for (const id of ids) {
          const value = keys[`${type}-${id}`];
          out[id] = value ? JSON.parse(JSON.stringify(value), BufferJSON.reviver) : undefined;
        }
        return out;
      },
      set: async (data) => {
        for (const type of Object.keys(data)) {
          for (const id of Object.keys(data[type])) {
            const value = data[type][id];
            if (value) {
              keys[`${type}-${id}`] = JSON.parse(JSON.stringify(value, BufferJSON.replacer));
            } else {
              delete keys[`${type}-${id}`];
            }
          }
        }
        persist();
      },
    },
  };

  return {
    state,
    saveCreds: async () => persist(),
    clear: async () => {
      await sb.from('whatsapp_session').delete().eq('id', 'auth');
    },
  };
};

/** pequeno estado auxiliar do serviço: o que já foi enviado e status dos cultos */
export const readMeta = async (sb) => {
  const { data } = await sb.from('whatsapp_session').select('data').eq('id', 'meta').maybeSingle();
  return data?.data ?? { sent: {}, events: {} };
};

export const writeMeta = async (sb, churchId, meta) => {
  const cutoff = Date.now() - 10 * 24 * 60 * 60 * 1000;
  for (const [key, at] of Object.entries(meta.sent ?? {})) {
    if (new Date(at).getTime() < cutoff) delete meta.sent[key];
  }
  await sb.from('whatsapp_session').upsert({
    id: 'meta',
    church_id: churchId,
    data: meta,
    updated_at: new Date().toISOString(),
  });
};
