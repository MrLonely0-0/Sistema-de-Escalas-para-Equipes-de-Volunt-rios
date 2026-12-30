import { isValidPhone, openWhatsApp } from './whatsapp';
import {
  WhatsAppRequestError,
  sendWhatsAppNow,
  whatsappServiceEnabled,
  type BroadcastRecipient,
  broadcastWhatsApp,
} from './whatsappService';

/**
 * Entrega de mensagem única e em lote com um caminho só:
 *
 *   1. se o serviço de WhatsApp está ligado na build → manda pela API
 *      (o número da igreja conectado por QR Code);
 *   2. se não está configurado, ou a API recusou, → abre o WhatsApp com a
 *      mensagem pronta (`wa.me`), como antes.
 *
 * Assim os botões "Cobrar", "Chamar no WhatsApp" e afins funcionam nos dois
 * modos sem código duplicado.
 */

export type DeliveryChannel = 'api' | 'queue' | 'link';

export interface DeliveryOutcome {
  channel: DeliveryChannel;
  /** mensagem pronta para o aviso na tela */
  label: string;
}

export const deliverWhatsApp = async ({
  phone,
  text,
  name,
  volunteerId,
  allowLinkFallback = true,
}: {
  phone: string;
  text: string;
  name?: string;
  volunteerId?: string;
  allowLinkFallback?: boolean;
}): Promise<DeliveryOutcome> => {
  if (whatsappServiceEnabled && isValidPhone(phone)) {
    try {
      const res = await sendWhatsAppNow({ phone, text, name, volunteerId });
      return res.sent
        ? { channel: 'api', label: 'Mensagem enviada pelo WhatsApp da igreja' }
        : { channel: 'queue', label: 'Mensagem na fila — sai em até 30 segundos' };
    } catch (err) {
      // WhatsApp desconectado é diferente de "serviço fora do ar": aqui avisamos
      // e NÃO jogamos a pessoa para o wa.me (era o que confundia a liderança)
      if (err instanceof WhatsAppRequestError && err.disconnected) throw err;
      if (!allowLinkFallback) throw err;
      // serviço dormindo/instável: segue pelo link para não travar a liderança
    }
  }
  openWhatsApp(phone, text);
  return {
    channel: 'link',
    label: whatsappServiceEnabled
      ? 'Abri o WhatsApp com a mensagem pronta (a integração não respondeu)'
      : 'Abri o WhatsApp com a mensagem pronta',
  };
};

/** Vários destinatários: entra na fila do serviço (sem abrir várias abas). */
export const deliverWhatsAppBatch = async ({
  recipients,
  text,
  dedupePrefix,
}: {
  recipients: BroadcastRecipient[];
  text: string;
  dedupePrefix?: string;
}) => broadcastWhatsApp({ recipients, text, dedupePrefix });
