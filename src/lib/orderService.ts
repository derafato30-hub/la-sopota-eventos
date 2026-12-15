import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { ENV } from '@/lib/env';
import { buildClientOrderWhatsAppMessage, buildWhatsAppUrl } from '@/lib/whatsapp';
import { isShortNoticeDate } from '@/lib/pricing';
import type { CartItem } from '@/modules/ordering/store/cartStore';
import type { EventType } from '@/types/domain';

export interface SubmitOrderInput {
  customerName: string;
  customerPhone: string;
  eventDate: string; // YYYY-MM-DD
  eventTime: string; // HH:mm
  notes: string;
  onsiteRequested: boolean;
  locationNotes: string;
  items: CartItem[];
  sourceLandingSlug?: string;
  utm?: Record<string, string>;
}

export interface SubmitOrderResult {
  orderCode: string;
  verifiedTotal: number;
  isShortNotice: boolean;
  whatsappMessage: string;
  whatsappUrl: string;
  persistedMode: 'supabase' | 'local_preview';
}

const LOCAL_ORDERS_KEY = 'lasopota_preview_orders_v1';

function detectPrimaryEventType(items: CartItem[]): { type: EventType; label: string } {
  if (items.some((i) => i.categoryKind === 'corporate_package')) {
    return { type: 'corporate', label: 'Evento Corporativo y Catering' };
  }
  if (items.some((i) => i.categoryKind === 'casual_plate')) {
    return { type: 'casual', label: 'Eventos Casuales (Taqueadas / Pupusas)' };
  }
  if (items.every((i) => i.categoryKind === 'boquita')) {
    return { type: 'boquitas', label: 'Boquitas Navideñas' };
  }
  return { type: 'seasonal', label: 'Menú Navideño 2026' };
}

export async function submitPublicOrder(input: SubmitOrderInput): Promise<SubmitOrderResult> {
  const totalAmount = input.items.reduce((sum, item) => sum + item.lineTotal, 0);
  const todayIso = new Date().toISOString().slice(0, 10);
  const shortNotice = isShortNoticeDate(input.eventDate, todayIso, 3);
  const primary = detectPrimaryEventType(input.items);

  const lines = input.items.map((item) => {
    const detailText = item.details.length > 0 ? ` [${item.details.join('; ')}]` : '';
    return `${item.quantity}x ${item.name}${detailText} — L. ${item.lineTotal.toLocaleString('es-HN')}`;
  });

  const onsiteNotice = input.onsiteRequested
    ? 'Solicitó preparación/servicio en el lugar del evento (conlleva costo adicional de movilización según zona).'
    : primary.type === 'casual'
      ? 'Modalidad: Recoger en bandejas en casa.'
      : undefined;

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('create-order', {
        body: {
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          eventDate: input.eventDate,
          eventTime: input.eventTime,
          eventType: primary.type,
          notes: input.notes,
          onsiteRequested: input.onsiteRequested,
          locationNotes: input.locationNotes,
          sourceLandingSlug: input.sourceLandingSlug ?? null,
          utm: input.utm ?? {},
          items: input.items,
          honeypot: '',
        },
      });

      if (!error && data?.orderCode) {
        const whatsappMessage = buildClientOrderWhatsAppMessage({
          orderCode: data.orderCode,
          customerName: input.customerName,
          eventDate: input.eventDate,
          eventTime: input.eventTime,
          eventTypeLabel: primary.label,
          lines,
          totalAmount: Number(data.verifiedTotal ?? totalAmount),
          isShortNotice: shortNotice,
          onsiteNotice,
          locationNotes: input.onsiteRequested ? input.locationNotes : undefined,
        });
        return {
          orderCode: data.orderCode,
          verifiedTotal: Number(data.verifiedTotal ?? totalAmount),
          isShortNotice: shortNotice,
          whatsappMessage,
          whatsappUrl: buildWhatsAppUrl(whatsappMessage, ENV.whatsappNumber),
          persistedMode: 'supabase',
        };
      }
    } catch {
      // Fallback limpio al modo preview local si la Edge Function aún no está desplegada
    }
  }

  // Persistencia local inmediata para pruebas end-to-end antes de desplegar Supabase Edge Functions
  const existingRaw = localStorage.getItem(LOCAL_ORDERS_KEY);
  const existing = existingRaw ? (JSON.parse(existingRaw) as Array<Record<string, unknown>>) : [];
  const nextSeq = String(existing.length + 1).padStart(4, '0');
  const orderCode = `LSP-${new Date().getFullYear()}-${nextSeq}`;

  const previewRecord = {
    id: `local-ord-${Date.now()}`,
    orderCode,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    eventType: primary.type,
    eventDate: input.eventDate,
    eventTime: input.eventTime,
    hasCateringMobilization: input.onsiteRequested,
    locationNotes: input.locationNotes,
    status: 'pending_review',
    isShortNotice: shortNotice,
    totalAmount,
    paidAmount: 0,
    balanceDue: totalAmount,
    paymentStatus: 'unpaid',
    notes: input.notes,
    items: input.items,
    utm: input.utm ?? {},
    createdAt: new Date().toISOString(),
  };

  localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify([previewRecord, ...existing]));

  const whatsappMessage = buildClientOrderWhatsAppMessage({
    orderCode,
    customerName: input.customerName,
    eventDate: input.eventDate,
    eventTime: input.eventTime,
    eventTypeLabel: primary.label,
    lines,
    totalAmount,
    isShortNotice: shortNotice,
    onsiteNotice,
    locationNotes: input.onsiteRequested ? input.locationNotes : undefined,
  });

  return {
    orderCode,
    verifiedTotal: totalAmount,
    isShortNotice: shortNotice,
    whatsappMessage,
    whatsappUrl: buildWhatsAppUrl(whatsappMessage, ENV.whatsappNumber),
    persistedMode: 'local_preview',
  };
}
