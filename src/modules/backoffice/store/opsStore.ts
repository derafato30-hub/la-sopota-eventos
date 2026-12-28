import { create } from 'zustand';
import { explodeChristmasComboToKdsUnits } from '@/lib/kitchen-batching';
import { roundMoney } from '@/lib/pricing';
import { supabase } from '@/lib/supabase';
import { useQuotesStore } from '../quotes/quotesStore';
import type {
  EventType,
  KdsProductionUnit,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '@/types/domain';
import type { CartItem } from '@/modules/ordering/store/cartStore';

export interface OpsPayment {
  id: string;
  orderId: string;
  amount: number;
  method: PaymentMethod;
  referenceNumber?: string;
  paidAt: string; // ISO
  recordedByName: string;
  isVoided: boolean;
  voidReason?: string;
  notes?: string;
}

export interface OpsOrder {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  eventType: EventType;
  eventDate: string; // YYYY-MM-DD
  eventTime: string; // HH:mm
  guestCount?: number;
  hasCateringMobilization: boolean;
  locationNotes?: string;
  status: OrderStatus;
  denialReason?: string;
  isShortNotice: boolean;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentStatus: PaymentStatus;
  kitchenStatus: 'pending' | 'in_progress' | 'ready';
  notes?: string;
  items: CartItem[];
  isTestOrder: boolean;
  createdAt: string;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo',
  transferencia_bac: 'Transferencia BAC',
  transferencia_ficohsa: 'Transferencia Ficohsa',
  transferencia_atlantida: 'Transferencia Atlántida',
  transferencia_banpais: 'Transferencia Banpaís',
  deposito: 'Depósito Bancario',
  tarjeta_pos: 'Tarjeta / POS',
  otro: 'Otro',
};

const STORAGE_ORDERS_KEY = 'lasopota_orders_v2';
const STORAGE_PAYMENTS_KEY = 'lasopota_payments_v2';
const STORAGE_KDS_KEY = 'lasopota_kds_v2';

function inferKdsCategoryFromName(name: string): KdsProductionUnit['category'] {
  const n = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (n.includes('arroz')) return 'arroz';
  if (n.includes('pierna') || n.includes('lomo') || n.includes('costilla') || n.includes('cerdo') || n.includes('res') || n.includes('carne')) {
    return 'carne';
  }
  if (n.includes('pollo') || n.includes('pavo') || n.includes('ave')) return 'ave';
  if (n.includes('pure') || n.includes('papa') || n.includes('vegetal') || n.includes('brocoli') || n.includes('hongo')) {
    return 'papa_vegetal';
  }
  if (n.includes('ensalada')) return 'ensalada';
  if (n.includes('pupusa')) return 'pupusas';
  if (n.includes('taco') || n.includes('gringa')) return 'taqueada';
  if (n.includes('boquita') || n.includes('torreja')) return 'boquita';
  return 'extra';
}

function buildKdsUnitsForOrder(order: OpsOrder): KdsProductionUnit[] {
  const units: KdsProductionUnit[] = [];
  let counter = 1;

  for (const item of order.items) {
    if (item.categoryKind === 'christmas_combo' && item.meta) {
      const meta = item.meta as {
        selectedProteins?: Array<{ key: string; name: string; count: number }>;
        selectedSides?: Array<{ optionKey?: string; key?: string; name: string; kitchenCategory?: KdsProductionUnit['category']; category?: KdsProductionUnit['category'] }>;
      };
      const exploded = explodeChristmasComboToKdsUnits({
        orderId: order.id,
        orderCode: order.orderCode,
        customerName: order.customerName,
        eventDate: order.eventDate,
        eventTime: order.eventTime,
        comboSku: item.sku,
        servingsPax: item.servingsPax ?? 5,
        quantity: item.quantity,
        selectedProteins: meta.selectedProteins,
        selectedSides: (meta.selectedSides ?? []).map((s) => ({
          key: s.optionKey ?? s.key ?? s.name,
          name: s.name,
          category: s.kitchenCategory ?? s.category ?? 'arroz',
        })),
      });
      for (const u of exploded) {
        units.push({ ...u, id: `${order.id}-u-${counter++}` });
      }
      continue;
    }

    // Para cenas personales, arma tu cena, boquitas, platos casuales o corporativos
    const trayCount = item.categoryKind === 'boquita' || item.categoryKind === 'corporate_package'
      ? 1
      : Math.max(1, Math.floor(item.quantity));

    const isFromQuote = item.sku.startsWith('CUSTOM-') || item.sku.startsWith('QUOTE-ITEM-');
    const inferred = inferKdsCategoryFromName(item.name);
    const category: KdsProductionUnit['category'] =
      isFromQuote
        ? 'especial'
        : item.categoryKind === 'christmas_personal'
          ? 'personal'
          : item.categoryKind === 'boquita'
            ? 'boquita'
            : item.categoryKind === 'corporate_package'
              ? 'corporativo'
              : item.categoryKind === 'casual_plate'
                ? item.name.toLowerCase().includes('pupusa')
                  ? 'pupusas'
                  : 'taqueada'
                : order.eventType === 'custom' && inferred === 'extra'
                  ? 'especial'
                  : inferred;

    const sizeLabel =
      item.categoryKind === 'boquita'
        ? `${item.quantity} uds`
        : item.categoryKind === 'corporate_package'
          ? `${item.servingsPax ?? 15} invitados`
          : item.servingsPax && item.servingsPax > 1
            ? `Bandeja ${item.servingsPax} personas`
            : item.subtitle ?? 'Unidad';

    const unitKey = `${item.sku.toLowerCase()}__${sizeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    const unitLabel =
      item.categoryKind === 'boquita'
        ? `${item.name} (${item.quantity} uds)`
        : item.name;

    for (let i = 1; i <= trayCount; i += 1) {
      units.push({
        id: `${order.id}-u-${counter++}`,
        orderId: order.id,
        orderCode: order.orderCode,
        customerName: order.customerName,
        eventDate: order.eventDate,
        eventTime: order.eventTime,
        unitKey,
        unitLabel,
        traySizeLabel: sizeLabel,
        category,
        trayIndex: i,
        trayTotalForItem: trayCount,
        isServed: false,
      });
    }
  }

  if (units.length === 0) {
    // Si es un pedido convertido desde cotización sin order_items en DB, recuperar ítems desde useQuotesStore
    const quoteMatch = order.notes?.match(/#(COT-\d{4}-\d{4})/i);
    const matchedQuote = quoteMatch
      ? useQuotesStore.getState().quotes.find(
          (q) => q.quoteCode.toUpperCase() === quoteMatch[1].toUpperCase(),
        )
      : undefined;

    if (matchedQuote && matchedQuote.items.length > 0) {
      for (const qi of matchedQuote.items) {
        const trayCount = Math.max(1, Math.floor(qi.quantity));
        const label = qi.description
          ? `${qi.customName} (${qi.description})`
          : qi.customName;
        for (let i = 1; i <= trayCount; i += 1) {
          units.push({
            id: `${order.id}-u-${counter++}`,
            orderId: order.id,
            orderCode: order.orderCode,
            customerName: order.customerName,
            eventDate: order.eventDate,
            eventTime: order.eventTime,
            unitKey: `especial__${order.orderCode.toLowerCase()}__${qi.id}`,
            unitLabel: label,
            traySizeLabel: `${qi.quantity} ${qi.pricingUnit}`,
            category: 'especial',
            trayIndex: i,
            trayTotalForItem: trayCount,
            isServed: false,
          });
        }
      }
    } else {
      units.push({
        id: `${order.id}-u-1`,
        orderId: order.id,
        orderCode: order.orderCode,
        customerName: order.customerName,
        eventDate: order.eventDate,
        eventTime: order.eventTime,
        unitKey: `especial__${order.orderCode.toLowerCase()}`,
        unitLabel: order.notes?.trim() || 'Pedido Especial',
        traySizeLabel: order.guestCount ? `${order.guestCount} personas` : 'Especial',
        category: 'especial',
        trayIndex: 1,
        trayTotalForItem: 1,
        isServed: false,
      });
    }
  }

  return units;
}

function hydrateState(): {
  orders: OpsOrder[];
  payments: OpsPayment[];
  kdsUnits: KdsProductionUnit[];
} {
  try {
    const rawOrders = localStorage.getItem(STORAGE_ORDERS_KEY);
    const rawPayments = localStorage.getItem(STORAGE_PAYMENTS_KEY);
    const rawKds = localStorage.getItem(STORAGE_KDS_KEY);

    if (!rawOrders) {
      localStorage.removeItem('lasopota_preview_orders_v1');
      localStorage.removeItem('lasopota_preview_payments_v1');
      localStorage.removeItem('lasopota_preview_kds_v1');
      const empty = { orders: [] as OpsOrder[], payments: [] as OpsPayment[], kdsUnits: [] as KdsProductionUnit[] };
      localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(empty.orders));
      localStorage.setItem(STORAGE_PAYMENTS_KEY, JSON.stringify(empty.payments));
      localStorage.setItem(STORAGE_KDS_KEY, JSON.stringify(empty.kdsUnits));
      return empty;
    }

    const parsedOrders = (JSON.parse(rawOrders) as Array<Partial<OpsOrder>>).map((o, idx) => ({
      id: o.id ?? `ord-${idx}`,
      orderCode: o.orderCode ?? `LSP-2026-${String(idx + 1).padStart(4, '0')}`,
      customerName: o.customerName ?? 'Cliente',
      customerPhone: o.customerPhone ?? '',
      eventType: o.eventType ?? 'seasonal',
      eventDate: o.eventDate ?? new Date().toISOString().slice(0, 10),
      eventTime: o.eventTime ?? '12:00',
      guestCount: o.guestCount,
      hasCateringMobilization: Boolean(o.hasCateringMobilization),
      locationNotes: o.locationNotes,
      status: o.status ?? 'pending_review',
      denialReason: o.denialReason,
      isShortNotice: Boolean(o.isShortNotice),
      totalAmount: Number(o.totalAmount ?? 0),
      paidAmount: Number(o.paidAmount ?? 0),
      balanceDue: Number(o.balanceDue ?? o.totalAmount ?? 0),
      paymentStatus: o.paymentStatus ?? 'unpaid',
      kitchenStatus: o.kitchenStatus ?? 'pending',
      notes: o.notes,
      items: o.items ?? [],
      isTestOrder: Boolean(o.isTestOrder),
      createdAt: o.createdAt ?? new Date().toISOString(),
    })) as OpsOrder[];

    const parsedPayments: OpsPayment[] = rawPayments ? JSON.parse(rawPayments) : [];
    const parsedKds: KdsProductionUnit[] = rawKds ? JSON.parse(rawKds) : [];

    return { orders: parsedOrders, payments: parsedPayments, kdsUnits: parsedKds };
  } catch {
    return { orders: [], payments: [], kdsUnits: [] };
  }
}

function persistAll(orders: OpsOrder[], payments: OpsPayment[], kdsUnits: KdsProductionUnit[]) {
  try {
    localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(orders));
    localStorage.setItem(STORAGE_PAYMENTS_KEY, JSON.stringify(payments));
    localStorage.setItem(STORAGE_KDS_KEY, JSON.stringify(kdsUnits));
  } catch {
    // ignore storage quota errors in restricted environments
  }
}

function isUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

function parseOrderItemRow(row: Record<string, unknown>, idx: number): CartItem {
  const rawNotes = typeof row.notes === 'string' ? row.notes : '';
  if (rawNotes.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawNotes) as Partial<CartItem>;
      if (parsed && parsed.name && parsed.lineTotal !== undefined) {
        return {
          id: String(row.id ?? parsed.id ?? `item-${idx}`),
          sku: String(parsed.sku ?? `SKU-${idx}`),
          menuSlug: String(parsed.menuSlug ?? 'navidad-2026'),
          eventType: parsed.eventType ?? 'seasonal',
          categoryKind: parsed.categoryKind ?? 'christmas_alacarte',
          name: String(parsed.name),
          subtitle: parsed.subtitle,
          details: Array.isArray(parsed.details) ? parsed.details : [],
          quantity: Number(parsed.quantity ?? row.quantity ?? 1),
          unitPrice: Number(parsed.unitPrice ?? row.unit_price ?? 0),
          surchargePerUnit: Number(parsed.surchargePerUnit ?? row.surcharge_total ?? 0),
          servingsPax: parsed.servingsPax ?? (row.servings_pax ? Number(row.servings_pax) : undefined),
          lineTotal: Number(parsed.lineTotal ?? row.line_total ?? 0),
          meta: parsed.meta,
        };
      }
    } catch {
      // fallback a columnas
    }
  }
  return {
    id: String(row.id ?? `item-${idx}`),
    sku: `SKU-${idx}`,
    menuSlug: 'navidad-2026',
    eventType: 'seasonal',
    categoryKind: (row.item_kind as CartItem['categoryKind']) ?? 'christmas_alacarte',
    name: String(row.item_name_snapshot ?? 'Platillo'),
    details: [],
    quantity: Number(row.quantity ?? 1),
    unitPrice: Number(row.unit_price ?? 0),
    surchargePerUnit: Number(row.surcharge_total ?? 0),
    servingsPax: row.servings_pax ? Number(row.servings_pax) : undefined,
    lineTotal: Number(row.line_total ?? 0),
  };
}

interface OpsStoreState {
  orders: OpsOrder[];
  payments: OpsPayment[];
  kdsUnits: KdsProductionUnit[];
  syncError: string | null;
  isSyncing: boolean;
  clearSyncError: () => void;
  syncFromStorage: () => void;
  syncFromSupabase: () => Promise<void>;
  approveOrder: (orderId: string) => void;
  denyOrder: (orderId: string, reason: string) => void;
  markOrderDelivered: (orderId: string) => void;
  createManualOrder: (payload: {
    customerName: string;
    customerPhone: string;
    eventType: EventType;
    eventDate: string;
    eventTime: string;
    hasCateringMobilization: boolean;
    locationNotes?: string;
    itemDescription: string;
    totalAmount: number;
    items?: CartItem[];
    notes?: string;
    isTestOrder: boolean;
    initialStatus?: OrderStatus;
  }) => OpsOrder;
  createOrderFromQuote: (payload: {
    quoteCode: string;
    customerName: string;
    customerPhone: string;
    eventType: EventType;
    eventTitle: string;
    eventDate: string;
    eventTime: string;
    guestCount?: number;
    hasCateringMobilization: boolean;
    locationNotes?: string;
    items: Array<{
      id: string;
      sectionGroup: string;
      customName: string;
      description?: string;
      pricingUnit: string;
      quantity: number;
      unitPriceOverride: number;
      isCustomItem: boolean;
    }>;
    applyIsv: boolean;
    subtotal: number;
    isvAmount: number;
    totalAmount: number;
    isTestOrder: boolean;
  }) => OpsOrder;
  recordPayment: (
    orderId: string,
    payload: {
      amount: number;
      method: PaymentMethod;
      referenceNumber?: string;
      paidAt: string;
      notes?: string;
      recordedByName: string;
    },
  ) => void;
  voidPayment: (paymentId: string, reason: string) => void;
  toggleKdsUnit: (unitId: string) => { previousServed: boolean; unitLabel: string } | null;
  updateOrder: (orderId: string, updates: Partial<OpsOrder>) => Promise<void>;
  cancelOrder: (orderId: string, reason?: string) => void;
  deleteOrder: (orderId: string) => void;
  cleanSandboxData: () => { ordersDeleted: number };
}

const initial = hydrateState();

async function insertOrderToSupabase(
  tempOrder: OpsOrder,
  onSynced: (realId: string, realCode: string) => void,
  onError: (msg: string) => void,
) {
  if (!supabase) return;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return;

    const { data: insertedOrder, error: ordErr } = await supabase
      .from('orders')
      .insert({
        customer_name_snapshot: tempOrder.customerName,
        customer_phone_snapshot: tempOrder.customerPhone,
        event_type: tempOrder.eventType,
        event_date: tempOrder.eventDate,
        event_time: tempOrder.eventTime,
        guest_count: tempOrder.guestCount ?? null,
        has_catering_mobilization: tempOrder.hasCateringMobilization,
        event_location_notes: tempOrder.locationNotes ?? null,
        status: tempOrder.status,
        is_short_notice: tempOrder.isShortNotice,
        subtotal: tempOrder.totalAmount,
        total_amount: tempOrder.totalAmount,
        paid_amount: tempOrder.paidAmount,
        balance_due: tempOrder.balanceDue,
        payment_status: tempOrder.paymentStatus,
        kitchen_status: tempOrder.kitchenStatus,
        notes: tempOrder.notes ?? null,
        is_test_order: tempOrder.isTestOrder,
      })
      .select('id, order_code')
      .single();

    if (ordErr || !insertedOrder) {
      onError(`No se pudo guardar el pedido en Supabase: ${ordErr?.message ?? 'Error desconocido'}`);
      return;
    }

    if (tempOrder.items.length > 0) {
      const itemsPayload = tempOrder.items.map((it) => ({
        order_id: insertedOrder.id,
        item_name_snapshot: it.name,
        item_kind: it.categoryKind,
        servings_pax: it.servingsPax ?? null,
        quantity: it.quantity,
        unit_price: it.unitPrice,
        surcharge_total: it.surchargePerUnit ?? 0,
        line_total: it.lineTotal,
        notes: JSON.stringify(it),
      }));
      await supabase.from('order_items').insert(itemsPayload);
    }

    onSynced(String(insertedOrder.id), String(insertedOrder.order_code));
  } catch (err) {
    onError(err instanceof Error ? err.message : 'Error de red al guardar pedido');
  }
}

export const useOpsStore = create<OpsStoreState>((set, get) => ({
  orders: initial.orders,
  payments: initial.payments,
  kdsUnits: initial.kdsUnits,
  syncError: null,
  isSyncing: false,

  clearSyncError: () => set({ syncError: null }),

  syncFromStorage: () => {
    const fresh = hydrateState();
    set(fresh);
  },

  syncFromSupabase: async () => {
    if (!supabase) return;
    set({ isSyncing: true });
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        set({ isSyncing: false });
        return;
      }

      const { data: orderRows, error: ordErr } = await supabase
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false });

      if (ordErr || !orderRows) {
        set({
          isSyncing: false,
          syncError: `No se pudieron cargar pedidos desde Supabase: ${ordErr?.message ?? 'Error de conexión'}`,
        });
        return;
      }

      const { data: payRows, error: payErr } = await supabase
        .from('order_payments')
        .select('*')
        .order('paid_at', { ascending: false });

      if (payErr) {
        console.warn('[OpsStore] Error cargando pagos:', payErr.message);
      }

      const { data: kdsProgressRow } = await supabase
        .from('cms_sections')
        .select('draft_config')
        .eq('section_key', 'ops_kds_progress_v1')
        .maybeSingle();

      const remoteServedUnits =
        (kdsProgressRow?.draft_config as { servedUnits?: Record<string, string> } | null)
          ?.servedUnits ?? null;

      const mappedOrders: OpsOrder[] = orderRows.map((row) => {
        const rawItems = Array.isArray(row.order_items)
          ? (row.order_items as Record<string, unknown>[])
          : [];
        return {
          id: String(row.id),
          orderCode: String(row.order_code),
          customerName: String(row.customer_name_snapshot),
          customerPhone: String(row.customer_phone_snapshot),
          eventType: (row.event_type as EventType) ?? 'seasonal',
          eventDate: String(row.event_date).slice(0, 10),
          eventTime: String(row.event_time).slice(0, 5),
          guestCount: row.guest_count !== null && row.guest_count !== undefined ? Number(row.guest_count) : undefined,
          hasCateringMobilization: Boolean(row.has_catering_mobilization),
          locationNotes: row.event_location_notes ? String(row.event_location_notes) : undefined,
          status: (row.status as OrderStatus) ?? 'pending_review',
          denialReason: row.denial_reason ? String(row.denial_reason) : undefined,
          isShortNotice: Boolean(row.is_short_notice),
          totalAmount: Number(row.total_amount ?? 0),
          paidAmount: Number(row.paid_amount ?? 0),
          balanceDue: Number(row.balance_due ?? row.total_amount ?? 0),
          paymentStatus: (row.payment_status as PaymentStatus) ?? 'unpaid',
          kitchenStatus: (row.kitchen_status as OpsOrder['kitchenStatus']) ?? 'pending',
          notes: row.notes ? String(row.notes) : undefined,
          items: rawItems.map((it, idx) => parseOrderItemRow(it, idx)),
          isTestOrder: Boolean(row.is_test_order),
          createdAt: String(row.created_at ?? new Date().toISOString()),
        };
      });

      const mappedPayments: OpsPayment[] = (payRows ?? []).map((p) => ({
        id: String(p.id),
        orderId: String(p.order_id),
        amount: Number(p.amount ?? 0),
        method: (p.payment_method as PaymentMethod) ?? 'efectivo',
        referenceNumber: p.reference_number ? String(p.reference_number) : undefined,
        paidAt: String(p.paid_at ?? new Date().toISOString()),
        recordedByName: 'Administración',
        isVoided: Boolean(p.is_voided),
        voidReason: p.void_reason ? String(p.void_reason) : undefined,
        notes: p.notes ? String(p.notes) : undefined,
      }));

      // Preservar pedidos y pagos locales pendientes de sincronización si los hubiera
      const existingLocalOrders = get().orders.filter((o) => !isUuid(o.id));
      const localOrderIds = new Set(existingLocalOrders.map((o) => o.id));
      const existingLocalPayments = get().payments.filter((p) => localOrderIds.has(p.orderId));

      const allOrders = [...mappedOrders, ...existingLocalOrders];
      const allPayments = [...mappedPayments, ...existingLocalPayments];

      const prevServedMap = new Map(get().kdsUnits.map((u) => [u.id, { isServed: u.isServed, servedAt: u.servedAt }]));
      const rebuiltKds = allOrders
        .filter((o) => o.status === 'approved' || o.status === 'confirmed' || o.status === 'in_preparation' || o.status === 'ready')
        .flatMap((o) => buildKdsUnitsForOrder(o))
        .map((u) => {
          if (remoteServedUnits) {
            const remoteServedAt = remoteServedUnits[u.id];
            return remoteServedAt
              ? { ...u, isServed: true, servedAt: remoteServedAt }
              : { ...u, isServed: false, servedAt: null };
          }
          const prev = prevServedMap.get(u.id);
          return prev ? { ...u, isServed: prev.isServed, servedAt: prev.servedAt } : u;
        });

      persistAll(allOrders, allPayments, rebuiltKds);
      set({ orders: allOrders, payments: allPayments, kdsUnits: rebuiltKds, isSyncing: false, syncError: null });
    } catch (err) {
      set({
        isSyncing: false,
        syncError: err instanceof Error ? err.message : 'Error sincronizando con Supabase',
      });
    }
  },

  approveOrder: (orderId) => {
    const state = get();
    const target = state.orders.find((o) => o.id === orderId);
    if (!target) return;

    // Si el pedido ya tiene algún abono registrado, pasa directo a 'confirmed' (Confirmado) y NO a 'approved' ("Sin Abono")
    const nextStatus: OrderStatus =
      target.paidAmount > 0 || target.paymentStatus !== 'unpaid' ? 'confirmed' : 'approved';

    const updatedOrders = state.orders.map((o) =>
      o.id === orderId ? { ...o, status: nextStatus, denialReason: undefined } : o,
    );

    // Asegura bandejas en KDS si aún no existen para que cocina pueda planificar
    const hasUnits = state.kdsUnits.some((u) => u.orderId === orderId);
    const updatedKds = hasUnits
      ? state.kdsUnits
      : [...state.kdsUnits, ...buildKdsUnitsForOrder({ ...target, status: nextStatus })];

    persistAll(updatedOrders, state.payments, updatedKds);
    set({ orders: updatedOrders, kdsUnits: updatedKds });

    if (supabase && isUuid(orderId)) {
      void supabase
        .from('orders')
        .update({ status: nextStatus, denial_reason: null })
        .eq('id', orderId)
        .then(({ error }) => {
          if (error) {
            set({ syncError: `No se pudo aprobar el pedido en Supabase: ${error.message}` });
          }
        });
    }
  },

  denyOrder: (orderId, reason) => {
    const state = get();
    const updatedOrders = state.orders.map((o) =>
      o.id === orderId ? { ...o, status: 'denied' as OrderStatus, denialReason: reason } : o,
    );
    const updatedKds = state.kdsUnits.filter((u) => u.orderId !== orderId);
    persistAll(updatedOrders, state.payments, updatedKds);
    set({ orders: updatedOrders, kdsUnits: updatedKds });

    if (supabase && isUuid(orderId)) {
      void supabase
        .from('orders')
        .update({ status: 'denied', denial_reason: reason })
        .eq('id', orderId)
        .then(({ error }) => {
          if (error) {
            set({ syncError: `No se pudo denegar el pedido en Supabase: ${error.message}` });
          }
        });
    }
  },

  markOrderDelivered: (orderId) => {
    const state = get();
    const updatedOrders = state.orders.map((o) =>
      o.id === orderId ? { ...o, status: 'delivered' as OrderStatus, kitchenStatus: 'ready' as const } : o,
    );
    persistAll(updatedOrders, state.payments, state.kdsUnits);
    set({ orders: updatedOrders });

    if (supabase && isUuid(orderId)) {
      void supabase
        .from('orders')
        .update({ status: 'delivered', kitchen_status: 'ready' })
        .eq('id', orderId)
        .then(({ error }) => {
          if (error) {
            set({ syncError: `No se pudo marcar entregado en Supabase: ${error.message}` });
          }
        });
    }
  },

  createManualOrder: (payload) => {
    const state = get();
    const seq = String(state.orders.length + 1).padStart(4, '0');
    const id = `man-ord-${Date.now()}`;
    const orderCode = `LSP-${new Date().getFullYear()}-${seq}`;
    const status = payload.initialStatus ?? 'confirmed';

    const newOrder: OpsOrder = {
      id,
      orderCode,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      eventType: payload.eventType,
      eventDate: payload.eventDate,
      eventTime: payload.eventTime,
      hasCateringMobilization: payload.hasCateringMobilization,
      locationNotes: payload.locationNotes,
      status,
      isShortNotice: false,
      totalAmount: roundMoney(payload.totalAmount),
      paidAmount: 0,
      balanceDue: roundMoney(payload.totalAmount),
      paymentStatus: 'unpaid',
      kitchenStatus: 'pending',
      notes: payload.notes,
      isTestOrder: payload.isTestOrder,
      createdAt: new Date().toISOString(),
      items:
        payload.items && payload.items.length > 0
          ? payload.items
          : [
              {
                id: `mi-${Date.now()}`,
                sku: 'MANUAL-ITEM',
                menuSlug: payload.eventType,
                eventType: payload.eventType,
                categoryKind: payload.eventType === 'corporate' ? 'corporate_package' : 'christmas_alacarte',
                name: payload.itemDescription,
                details: payload.notes ? [payload.notes] : ['Pedido registrado manualmente'],
                quantity: 1,
                unitPrice: roundMoney(payload.totalAmount),
                lineTotal: roundMoney(payload.totalAmount),
              },
            ],
    };

    const updatedOrders = [newOrder, ...state.orders];
    const updatedKds =
      status === 'confirmed' || status === 'approved'
        ? [...state.kdsUnits, ...buildKdsUnitsForOrder(newOrder)]
        : state.kdsUnits;

    persistAll(updatedOrders, state.payments, updatedKds);
    set({ orders: updatedOrders, kdsUnits: updatedKds });

    void insertOrderToSupabase(
      newOrder,
      (realId, realCode) => {
        const cur = get();
        const migratedOrders = cur.orders.map((o) =>
          o.id === id ? { ...o, id: realId, orderCode: realCode } : o,
        );
        const migratedKds = cur.kdsUnits.map((u) =>
          u.orderId === id ? { ...u, orderId: realId, orderCode: realCode } : u,
        );
        const migratedPayments = cur.payments.map((p) =>
          p.orderId === id ? { ...p, orderId: realId } : p,
        );
        persistAll(migratedOrders, migratedPayments, migratedKds);
        set({ orders: migratedOrders, payments: migratedPayments, kdsUnits: migratedKds });
      },
      (msg) => set({ syncError: msg }),
    );
    return newOrder;
  },

  createOrderFromQuote: (payload) => {
    const state = get();
    const seq = String(state.orders.length + 1).padStart(4, '0');
    const id = `q-ord-${Date.now()}`;
    const orderCode = `LSP-${new Date().getFullYear()}-${seq}`;

    const cartItems: CartItem[] = payload.items.map((it, idx) => ({
      id: `qi-ord-${Date.now()}-${idx}`,
      sku: it.isCustomItem ? `CUSTOM-${idx + 1}` : `QUOTE-ITEM-${idx + 1}`,
      menuSlug: payload.eventType,
      eventType: payload.eventType,
      categoryKind: payload.eventType === 'corporate' ? 'corporate_package' : 'christmas_alacarte',
      name: it.customName,
      subtitle: `${it.quantity} ${it.pricingUnit} · Precio pactado`,
      details: [
        it.sectionGroup,
        ...(it.description ? [it.description] : []),
        `Precio acordado: L. ${it.unitPriceOverride.toLocaleString('es-HN')}`,
      ],
      quantity: it.quantity,
      unitPrice: it.unitPriceOverride,
      servingsPax: payload.guestCount,
      lineTotal: roundMoney(it.quantity * it.unitPriceOverride),
    }));

    const newOrder: OpsOrder = {
      id,
      orderCode,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      eventType: payload.eventType,
      eventDate: payload.eventDate || new Date().toISOString().slice(0, 10),
      eventTime: payload.eventTime || '12:00',
      guestCount: payload.guestCount,
      hasCateringMobilization: payload.hasCateringMobilization,
      locationNotes: payload.locationNotes,
      status: 'confirmed',
      isShortNotice: false,
      totalAmount: roundMoney(payload.totalAmount),
      paidAmount: 0,
      balanceDue: roundMoney(payload.totalAmount),
      paymentStatus: 'unpaid',
      kitchenStatus: 'pending',
      notes: `Convertido desde Cotización #${payload.quoteCode} (${payload.eventTitle})${payload.applyIsv ? ` · Incluye ISV 15% (L. ${payload.isvAmount.toLocaleString('es-HN')})` : ''}`,
      items: cartItems,
      isTestOrder: payload.isTestOrder,
      createdAt: new Date().toISOString(),
    };

    const newUnits = buildKdsUnitsForOrder(newOrder);
    const updatedOrders = [newOrder, ...state.orders];
    const updatedKds = [...state.kdsUnits, ...newUnits];

    persistAll(updatedOrders, state.payments, updatedKds);
    set({ orders: updatedOrders, kdsUnits: updatedKds });

    void insertOrderToSupabase(
      newOrder,
      (realId, realCode) => {
        const cur = get();
        const migratedOrders = cur.orders.map((o) =>
          o.id === id ? { ...o, id: realId, orderCode: realCode } : o,
        );
        const migratedKds = cur.kdsUnits.map((u) =>
          u.orderId === id ? { ...u, orderId: realId, orderCode: realCode } : u,
        );
        const migratedPayments = cur.payments.map((p) =>
          p.orderId === id ? { ...p, orderId: realId } : p,
        );
        persistAll(migratedOrders, migratedPayments, migratedKds);
        set({ orders: migratedOrders, payments: migratedPayments, kdsUnits: migratedKds });
      },
      (msg) => set({ syncError: msg }),
    );
    return newOrder;
  },

  recordPayment: (orderId, payload) => {
    const state = get();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order || payload.amount <= 0) return;

    const newPayment: OpsPayment = {
      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      orderId,
      amount: roundMoney(payload.amount),
      method: payload.method,
      referenceNumber: payload.referenceNumber?.trim() || undefined,
      paidAt: payload.paidAt || new Date().toISOString(),
      recordedByName: payload.recordedByName,
      isVoided: false,
      notes: payload.notes?.trim() || undefined,
    };

    const updatedPayments = [newPayment, ...state.payments];
    const paidSum = roundMoney(
      updatedPayments
        .filter((p) => p.orderId === orderId && !p.isVoided)
        .reduce((s, p) => s + p.amount, 0),
    );
    const balance = roundMoney(Math.max(0, order.totalAmount - paidSum));
    const paymentStatus: PaymentStatus =
      paidSum <= 0 ? 'unpaid' : paidSum < order.totalAmount ? 'partial' : 'paid';
    const nextStatus: OrderStatus =
      order.status === 'pending_review' || order.status === 'approved' ? 'confirmed' : order.status;

    const updatedOrders = state.orders.map((o) =>
      o.id === orderId
        ? { ...o, paidAmount: paidSum, balanceDue: balance, paymentStatus, status: nextStatus }
        : o,
    );

    const hasUnits = state.kdsUnits.some((u) => u.orderId === orderId);
    const updatedKds = hasUnits
      ? state.kdsUnits
      : [...state.kdsUnits, ...buildKdsUnitsForOrder({ ...order, status: nextStatus })];

    persistAll(updatedOrders, updatedPayments, updatedKds);
    set({ orders: updatedOrders, payments: updatedPayments, kdsUnits: updatedKds });

    if (supabase && isUuid(orderId)) {
      void (async () => {
        const { data: insertedPay, error: payErr } = await supabase
          .from('order_payments')
          .insert({
            order_id: orderId,
            amount: payload.amount,
            payment_method: payload.method,
            reference_number: payload.referenceNumber ?? null,
            paid_at: payload.paidAt,
            notes: payload.notes ?? null,
          })
          .select('id')
          .single();

        if (payErr) {
          set({ syncError: `No se pudo guardar el abono en Supabase: ${payErr.message}` });
          return;
        }

        if (insertedPay?.id) {
          const cur = get();
          const syncedPayments = cur.payments.map((p) =>
            p.id === newPayment.id ? { ...p, id: String(insertedPay.id) } : p,
          );
          persistAll(cur.orders, syncedPayments, cur.kdsUnits);
          set({ payments: syncedPayments });
        }

        const { error: ordErr } = await supabase
          .from('orders')
          .update({
            paid_amount: paidSum,
            balance_due: balance,
            payment_status: paymentStatus,
            status: nextStatus,
          })
          .eq('id', orderId);

        if (ordErr) {
          set({ syncError: `Abono guardado, pero no se pudo actualizar el estado del pedido: ${ordErr.message}` });
        }
      })();
    }
  },

  voidPayment: (paymentId, reason) => {
    const state = get();
    const targetPay = state.payments.find((p) => p.id === paymentId && !p.isVoided);
    if (!targetPay || !reason.trim()) return;

    const updatedPayments = state.payments.map((p) =>
      p.id === paymentId ? { ...p, isVoided: true, voidReason: reason.trim() } : p,
    );

    const order = state.orders.find((o) => o.id === targetPay.orderId);
    if (!order) return;

    const paidSum = roundMoney(
      updatedPayments
        .filter((p) => p.orderId === order.id && !p.isVoided)
        .reduce((s, p) => s + p.amount, 0),
    );
    const balance = roundMoney(Math.max(0, order.totalAmount - paidSum));
    const paymentStatus: PaymentStatus =
      paidSum <= 0 ? 'unpaid' : paidSum < order.totalAmount ? 'partial' : 'paid';

    const updatedOrders = state.orders.map((o) =>
      o.id === order.id ? { ...o, paidAmount: paidSum, balanceDue: balance, paymentStatus } : o,
    );

    persistAll(updatedOrders, updatedPayments, state.kdsUnits);
    set({ orders: updatedOrders, payments: updatedPayments });

    if (supabase && isUuid(paymentId)) {
      void (async () => {
        const { error: payErr } = await supabase
          .from('order_payments')
          .update({ is_voided: true, void_reason: reason.trim(), voided_at: new Date().toISOString() })
          .eq('id', paymentId);

        if (payErr) {
          const { error: rpcErr } = await supabase.rpc('void_order_payment', {
            p_payment_id: paymentId,
            p_reason: reason.trim(),
          });
          if (rpcErr) {
            set({ syncError: `No se pudo anular el pago en Supabase: ${payErr.message}` });
            return;
          }
        }

        if (isUuid(order.id)) {
          const { error: ordErr } = await supabase
            .from('orders')
            .update({ paid_amount: paidSum, balance_due: balance, payment_status: paymentStatus })
            .eq('id', order.id);
          if (ordErr) {
            set({ syncError: `Pago anulado, pero no se pudo actualizar el saldo en Supabase: ${ordErr.message}` });
          }
        }
      })();
    }
  },

  toggleKdsUnit: (unitId) => {
    const state = get();
    const unit = state.kdsUnits.find((u) => u.id === unitId);
    if (!unit) return null;

    const nextServed = !unit.isServed;
    const updatedKds = state.kdsUnits.map((u) =>
      u.id === unitId
        ? { ...u, isServed: nextServed, servedAt: nextServed ? new Date().toISOString() : null }
        : u,
    );

    const orderUnits = updatedKds.filter((u) => u.orderId === unit.orderId);
    const servedCount = orderUnits.filter((u) => u.isServed).length;
    const kitchenStatus: OpsOrder['kitchenStatus'] =
      servedCount === 0 ? 'pending' : servedCount < orderUnits.length ? 'in_progress' : 'ready';

    const updatedOrders = state.orders.map((o) => {
      if (o.id !== unit.orderId) return o;
      let status = o.status;
      if (kitchenStatus === 'ready' && (status === 'confirmed' || status === 'in_preparation')) {
        status = 'ready';
      } else if (kitchenStatus === 'in_progress' && status === 'confirmed') {
        status = 'in_preparation';
      }
      return { ...o, kitchenStatus, status };
    });

    persistAll(updatedOrders, state.payments, updatedKds);
    set({ orders: updatedOrders, kdsUnits: updatedKds });

    // Sincronizar progreso KDS en Supabase para que todos los dispositivos vean los mismos platos listos
    if (supabase) {
      const targetOrder = updatedOrders.find((o) => o.id === unit.orderId);
      const client = supabase;
      void (async () => {
        try {
          const { data: sessionData } = await client.auth.getSession();
          if (!sessionData.session) return;

          if (targetOrder && isUuid(targetOrder.id)) {
            await client
              .from('orders')
              .update({
                kitchen_status: targetOrder.kitchenStatus,
                status: targetOrder.status,
              })
              .eq('id', targetOrder.id);
          }

          // Leer siempre el último estado por si se marcaron varias bandejas juntas
          const latestKds = get().kdsUnits;
          const servedUnitsMap: Record<string, string> = {};
          for (const u of latestKds) {
            if (u.isServed) {
              servedUnitsMap[u.id] = u.servedAt ?? new Date().toISOString();
            }
          }

          const { error: kdsErr } = await client.from('cms_sections').upsert(
            {
              section_key: 'ops_kds_progress_v1',
              section_type: 'media_text',
              label: 'KDS Progress Sync',
              is_visible: false,
              sort_order: 999,
              draft_config: { servedUnits: servedUnitsMap },
              published_config: {},
            },
            { onConflict: 'section_key' },
          );
          if (kdsErr) {
            console.warn('[OpsStore] Error guardando progreso KDS:', kdsErr.message);
          }
        } catch (err) {
          console.warn('[OpsStore] Error sincronizando progreso KDS:', err);
        }
      })();
    }

    return { previousServed: unit.isServed, unitLabel: `${unit.customerName} · ${unit.unitLabel}` };
  },

  updateOrder: async (orderId, updates) => {
    const state = get();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;

    const totalAmount =
      updates.totalAmount !== undefined ? roundMoney(updates.totalAmount) : order.totalAmount;
    const paidAmount = order.paidAmount;
    const balanceDue = roundMoney(Math.max(0, totalAmount - paidAmount));
    const paymentStatus: PaymentStatus =
      paidAmount <= 0 ? 'unpaid' : paidAmount >= totalAmount ? 'paid' : 'partial';

    const updatedOrder: OpsOrder = {
      ...order,
      ...updates,
      totalAmount,
      balanceDue,
      paymentStatus,
    };

    const updatedOrders = state.orders.map((o) => (o.id === orderId ? updatedOrder : o));

    // Si cambiaron los ítems, reconstruir unidades KDS conservando el estado servido previo
    let updatedKds = state.kdsUnits;
    const isKitchenActive =
      updatedOrder.status === 'approved' ||
      updatedOrder.status === 'confirmed' ||
      updatedOrder.status === 'in_preparation' ||
      updatedOrder.status === 'ready';

    if (!isKitchenActive) {
      updatedKds = updatedKds.filter((u) => u.orderId !== orderId);
    } else if (updates.items) {
      const prevServedById = new Map(
        state.kdsUnits
          .filter((u) => u.orderId === orderId)
          .map((u) => [u.id, { isServed: u.isServed, servedAt: u.servedAt }]),
      );
      const rebuiltForOrder = buildKdsUnitsForOrder(updatedOrder).map((u) => {
        const prev = prevServedById.get(u.id);
        return prev ? { ...u, isServed: prev.isServed, servedAt: prev.servedAt } : u;
      });
      updatedKds = [...updatedKds.filter((u) => u.orderId !== orderId), ...rebuiltForOrder];
    } else if (!updatedKds.some((u) => u.orderId === orderId)) {
      updatedKds = [...updatedKds, ...buildKdsUnitsForOrder(updatedOrder)];
    } else if (updates.eventDate || updates.eventTime || updates.customerName) {
      updatedKds = state.kdsUnits.map((u) => {
        if (u.orderId !== orderId) return u;
        return {
          ...u,
          eventDate: updates.eventDate ?? u.eventDate,
          eventTime: updates.eventTime ?? u.eventTime,
          customerName: updates.customerName ?? u.customerName,
        };
      });
    }

    persistAll(updatedOrders, state.payments, updatedKds);
    set({ orders: updatedOrders, kdsUnits: updatedKds, syncError: null });

    if (supabase && isUuid(orderId)) {
      const { error } = await supabase
        .from('orders')
        .update({
          customer_name_snapshot: updatedOrder.customerName,
          customer_phone_snapshot: updatedOrder.customerPhone,
          event_type: updatedOrder.eventType,
          event_date: updatedOrder.eventDate,
          event_time: updatedOrder.eventTime,
          guest_count: updatedOrder.guestCount ?? null,
          has_catering_mobilization: updatedOrder.hasCateringMobilization,
          event_location_notes: updatedOrder.locationNotes ?? null,
          status: updatedOrder.status,
          subtotal: updatedOrder.totalAmount,
          total_amount: updatedOrder.totalAmount,
          balance_due: updatedOrder.balanceDue,
          payment_status: updatedOrder.paymentStatus,
          notes: updatedOrder.notes ?? null,
        })
        .eq('id', orderId);
      if (error) {
        set({ syncError: `No se pudo guardar la edición en Supabase: ${error.message}` });
        return;
      }

      if (updates.items) {
        const { error: delItemsErr } = await supabase
          .from('order_items')
          .delete()
          .eq('order_id', orderId);
        if (delItemsErr) {
          set({ syncError: `No se pudieron actualizar los ítems en Supabase: ${delItemsErr.message}` });
          return;
        }
        if (updatedOrder.items.length > 0) {
          const itemsPayload = updatedOrder.items.map((it) => ({
            order_id: orderId,
            item_name_snapshot: it.name,
            item_kind: it.categoryKind,
            servings_pax: it.servingsPax ?? null,
            quantity: it.quantity,
            unit_price: it.unitPrice,
            surcharge_total: it.surchargePerUnit ?? 0,
            line_total: it.lineTotal,
            notes: JSON.stringify(it),
          }));
          const { error: insItemsErr } = await supabase
            .from('order_items')
            .insert(itemsPayload);
          if (insItemsErr) {
            set({ syncError: `No se pudieron guardar los nuevos ítems en Supabase: ${insItemsErr.message}` });
          }
        }
      }
    }
  },

  cancelOrder: (orderId, reason) => {
    const state = get();
    const updatedOrders = state.orders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: 'cancelled' as OrderStatus,
            denialReason: reason || 'Cancelado por administración',
          }
        : o,
    );
    // Al cancelar un pedido, retiramos sus bandejas de producción de la cocina
    const updatedKds = state.kdsUnits.filter((u) => u.orderId !== orderId);
    persistAll(updatedOrders, state.payments, updatedKds);
    set({ orders: updatedOrders, kdsUnits: updatedKds });

    if (supabase && isUuid(orderId)) {
      void supabase
        .from('orders')
        .update({ status: 'cancelled', denial_reason: reason || 'Cancelado por administración' })
        .eq('id', orderId)
        .then(({ error }) => {
          if (error) {
            set({ syncError: `No se pudo cancelar en Supabase: ${error.message}` });
          }
        });
    }
  },

  deleteOrder: (orderId) => {
    const state = get();
    const updatedOrders = state.orders.filter((o) => o.id !== orderId);
    const updatedPayments = state.payments.filter((p) => p.orderId !== orderId);
    const updatedKds = state.kdsUnits.filter((u) => u.orderId !== orderId);
    persistAll(updatedOrders, updatedPayments, updatedKds);
    set({ orders: updatedOrders, payments: updatedPayments, kdsUnits: updatedKds });

    if (supabase && isUuid(orderId)) {
      void (async () => {
        const { error: rpcErr } = await supabase.rpc('delete_order_admin', { p_order_id: orderId });
        if (!rpcErr) return;

        const { error } = await supabase.from('orders').delete().eq('id', orderId);
        if (error) {
          set({
            syncError: `No se pudo eliminar en Supabase (${error.message}). Ejecuta el PUBLIC_ORDER_RPC.sql actualizado en Supabase.`,
          });
        }
      })();
    }
  },

  cleanSandboxData: () => {
    const state = get();
    const testOrderIds = state.orders.filter((o) => o.isTestOrder && isUuid(o.id)).map((o) => o.id);
    const keptOrders = state.orders.filter((o) => !o.isTestOrder);
    const keptIds = new Set(keptOrders.map((o) => o.id));
    const keptPayments = state.payments.filter((p) => keptIds.has(p.orderId));
    const keptKds = state.kdsUnits.filter((u) => keptIds.has(u.orderId));
    const ordersDeleted = state.orders.length - keptOrders.length;

    persistAll(keptOrders, keptPayments, keptKds);
    set({ orders: keptOrders, payments: keptPayments, kdsUnits: keptKds });

    if (supabase && testOrderIds.length > 0) {
      void supabase
        .from('orders')
        .delete()
        .in('id', testOrderIds)
        .then(({ error }) => {
          if (error) {
            set({ syncError: `No se pudieron borrar pruebas en Supabase: ${error.message}` });
          }
        });
    }
    return { ordersDeleted };
  },
}));
