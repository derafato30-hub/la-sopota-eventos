import { ENV } from './env';
import { formatLempiras } from './pricing';

export function buildWhatsAppUrl(message: string, phoneNumber = ENV.whatsappNumber): string {
  const cleanPhone = phoneNumber.replace(/\D/g, '');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export interface ClientOrderWhatsAppPayload {
  orderCode: string;
  customerName: string;
  eventDate: string;
  eventTime: string;
  eventTypeLabel: string;
  lines: string[];
  totalAmount: number;
  isShortNotice?: boolean;
  onsiteNotice?: string;
  locationNotes?: string;
}

export function buildClientOrderWhatsAppMessage(payload: ClientOrderWhatsAppPayload): string {
  const parts: string[] = [
    `¡Hola La Sopota! Acabo de registrar mi pedido *#${payload.orderCode}* (${payload.eventTypeLabel}).`,
    `👤 *Cliente:* ${payload.customerName}`,
    `📅 *Fecha y hora:* ${payload.eventDate} · ${payload.eventTime}`,
    '',
    '*Detalle del pedido:*',
    ...payload.lines.map((line) => `• ${line}`),
    '',
    `💰 *Total estimado:* ${formatLempiras(payload.totalAmount)}`,
  ];

  if (payload.locationNotes) {
    parts.push(`📍 *Lugar del evento:* ${payload.locationNotes}`);
  }
  if (payload.onsiteNotice) {
    parts.push(`ℹ️ _${payload.onsiteNotice}_`);
  }
  if (payload.isShortNotice) {
    parts.push(`⚠️ _Nota: Faltan menos de 3 días; quedo atento(a) a confirmación de disponibilidad._`);
  }

  return parts.join('\n');
}

export function buildAdminDecisionWhatsAppMessage(params: {
  decision: 'approved' | 'denied';
  customerName: string;
  orderCode: string;
  eventDate: string;
  totalAmount: number;
  reason?: string;
  bankInfo?: string;
}): string {
  if (params.decision === 'approved') {
    const suggestedHalf = formatLempiras(params.totalAmount / 2);
    const bankLine = params.bankInfo ? `\n🏦 *Cuentas:* ${params.bankInfo}` : '';
    return `¡Hola ${params.customerName}! ✅ Confirmamos disponibilidad en *La Sopota Eventos* para tu pedido *#${params.orderCode}* del *${params.eventDate}*.\nPara reservar formalmente tu cupo puedes realizar tu anticipo (sugerido 50%: ${suggestedHalf}) y enviarnos tu comprobante por aquí.${bankLine}`;
  }

  const reasonText = params.reason ? ` (${params.reason})` : '';
  return `¡Hola ${params.customerName}! Gracias por escribir a *La Sopota Eventos*. Lamentablemente para el *${params.eventDate}* ya alcanzamos nuestro cupo máximo en cocina${reasonText}. Con gusto podemos ofrecerte otra fecha u horario disponible.`;
}
