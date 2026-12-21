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

const LOCAL_ORDERS_KEY = 'lasopota_orders_v2';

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

  const guestCount = input.items.reduce((max, i) => {
    const pax = (i.servingsPax ?? 0) * (i.categoryKind === 'corporate_package' ? 1 : i.quantity);
    return Math.max(max, pax);
  }, 0);

  if (isSupabaseConfigured && supabase) {
    // 1. Vía directa RPC SECURITY DEFINER (no requiere Edge Functions desplegadas)
    try {
      const { data: rpcData, error: rpcError } = await supabase.rpc('submit_public_order', {
        p_customer_name: input.customerName,
        p_customer_phone: input.customerPhone,
        p_event_type: primary.type,
        p_event_date: input.eventDate,
        p_event_time: input.eventTime,
        p_guest_count: guestCount > 0 ? guestCount : null,
        p_has_mobilization: input.onsiteRequested,
        p_location_notes: input.locationNotes || null,
        p_is_short_notice: shortNotice,
        p_total_amount: totalAmount,
        p_notes: input.notes || null,
        p_source_utm: input.utm ?? {},
        p_items: input.items,
      });

      const parsedRpc = rpcData as { order_code?: string; total_amount?: number } | null;
      if (!rpcError && parsedRpc?.order_code) {
        const whatsappMessage = buildClientOrderWhatsAppMessage({
          orderCode: parsedRpc.order_code,
          customerName: input.customerName,
          eventDate: input.eventDate,
          eventTime: input.eventTime,
          eventTypeLabel: primary.label,
          lines,
          totalAmount: Number(parsedRpc.total_amount ?? totalAmount),
          isShortNotice: shortNotice,
          onsiteNotice,
          locationNotes: input.onsiteRequested ? input.locationNotes : undefined,
        });
        return {
          orderCode: parsedRpc.order_code,
          verifiedTotal: Number(parsedRpc.total_amount ?? totalAmount),
          isShortNotice: shortNotice,
          whatsappMessage,
          whatsappUrl: buildWhatsAppUrl(whatsappMessage, ENV.whatsappNumber),
          persistedMode: 'supabase',
        };
      }
    } catch {
      // Continúa con Edge Function o fallback local
    }

    // 2. Vía Edge Function create-order (si está desplegada)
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
