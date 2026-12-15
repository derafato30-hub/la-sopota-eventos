import { create } from 'zustand';
import { explodeChristmasComboToKdsUnits } from '@/lib/kitchen-batching';
import { roundMoney } from '@/lib/pricing';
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

const STORAGE_ORDERS_KEY = 'lasopota_preview_orders_v1';
const STORAGE_PAYMENTS_KEY = 'lasopota_preview_payments_v1';
const STORAGE_KDS_KEY = 'lasopota_preview_kds_v1';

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

    const category: KdsProductionUnit['category'] =
      item.categoryKind === 'christmas_personal'
        ? 'personal'
        : item.categoryKind === 'boquita'
          ? 'boquita'
          : item.categoryKind === 'corporate_package'
            ? 'corporativo'
            : item.categoryKind === 'casual_plate'
              ? item.name.toLowerCase().includes('pupusa')
                ? 'pupusas'
                : 'taqueada'
              : 'extra';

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

  return units;
}

function createInitialSandboxSeed(): {
  orders: OpsOrder[];
  payments: OpsPayment[];
  kdsUnits: KdsProductionUnit[];
} {
  const sampleOrders: OpsOrder[] = [
    {
      id: 'seed-ord-1',
      orderCode: 'LSP-2026-0001',
      customerName: 'María Fernanda López',
      customerPhone: '9942-8120',
      eventType: 'seasonal',
      eventDate: '2026-12-24',
      eventTime: '14:00',
      hasCateringMobilization: false,
      status: 'confirmed',
      isShortNotice: false,
      totalAmount: 3380,
      paidAmount: 1500,
      balanceDue: 1880,
      paymentStatus: 'partial',
      kitchenStatus: 'in_progress',
      notes: 'Favor empacar gravy aparte.',
      isTestOrder: true,
      createdAt: '2026-12-10T15:20:00Z',
      items: [
        {
          id: 'si-1',
          sku: 'NAV-CMB5-TRADICION',
          menuSlug: 'navidad-2026',
          eventType: 'seasonal',
          categoryKind: 'christmas_combo',
          name: 'Tradición Hondureña (Cerdo)',
          subtitle: 'Combo 5 personas',
          details: ['Arroz navideño (+L. 50 Premium)', 'Ensalada Waldorf (+L. 50 Premium)', 'Puré de papas cremoso'],
          quantity: 2,
          unitPrice: 1590,
          surchargePerUnit: 100,
          servingsPax: 5,
          lineTotal: 3380,
          meta: {
            selectedSides: [
              { optionKey: 'arroz_navideno', name: 'Arroz navideño', kitchenCategory: 'arroz' },
              { optionKey: 'ensalada_waldorf', name: 'Ensalada Waldorf', kitchenCategory: 'ensalada' },
              { optionKey: 'pure_papas_cremoso', name: 'Puré de papas cremoso', kitchenCategory: 'papa_vegetal' },
            ],
          },
        },
      ],
    },
    {
      id: 'seed-ord-2',
      orderCode: 'LSP-2026-0002',
      customerName: 'Carlos Eduardo Ramos',
      customerPhone: '9812-4410',
      eventType: 'seasonal',
      eventDate: '2026-12-24',
      eventTime: '16:30',
      hasCateringMobilization: false,
      status: 'confirmed',
      isShortNotice: false,
      totalAmount: 5100,
      paidAmount: 5100,
      balanceDue: 0,
      paymentStatus: 'paid',
      kitchenStatus: 'pending',
      notes: 'Combo grande mezclado 1 Pierna + 1 Costilla.',
      isTestOrder: true,
      createdAt: '2026-12-11T10:15:00Z',
      items: [
        {
          id: 'si-2',
          sku: 'NAV-CMB20-FINANIO',
          menuSlug: 'navidad-2026',
          eventType: 'seasonal',
          categoryKind: 'christmas_combo',
          name: 'Fiesta de Fin de Año (20 personas - Mixto)',
          subtitle: 'Combo 20 personas',
          details: [
            '1x Pierna horneada (5 libras)',
            '1x Costilla tradicional (5 libras)',
            'Arroz navideño (+L. 200 Premium)',
            'Ensalada de lechuga tradicional',
            'Papas gratinadas 3 quesos (+L. 200 Premium)',
          ],
          quantity: 1,
          unitPrice: 4700,
          surchargePerUnit: 400,
          servingsPax: 20,
          lineTotal: 5100,
          meta: {
            selectedProteins: [
              { key: 'pierna_horneada', name: 'Pierna horneada', count: 1 },
              { key: 'costilla_tradicional', name: 'Costilla tradicional', count: 1 },
            ],
            selectedSides: [
              { optionKey: 'arroz_navideno', name: 'Arroz navideño', kitchenCategory: 'arroz' },
              { optionKey: 'ensalada_lechuga', name: 'Ensalada de lechuga tradicional', kitchenCategory: 'ensalada' },
              { optionKey: 'papas_gratinadas', name: 'Papas gratinadas (3 quesos)', kitchenCategory: 'papa_vegetal' },
            ],
          },
        },
      ],
    },
    {
      id: 'seed-ord-3',
      orderCode: 'LSP-2026-0003',
      customerName: 'Grupo Industrial Comayagua',
      customerPhone: '9750-3300',
      eventType: 'corporate',
      eventDate: '2026-12-20',
      eventTime: '19:00',
      guestCount: 30,
      hasCateringMobilization: true,
      locationNotes: 'Salón Corporativo Zona Industrial — requiere montaje en loza blanca',
      status: 'pending_review',
      isShortNotice: true,
      totalAmount: 11200,
      paidAmount: 0,
      balanceDue: 11200,
      paymentStatus: 'unpaid',
      kitchenStatus: 'pending',
      notes: 'Confirmar cotización formal con alquiler de cristalería e ISV 15%.',
      isTestOrder: true,
      createdAt: '2026-12-18T14:00:00Z',
      items: [
        {
          id: 'si-3',
          sku: 'CORP-EVENTO-30PAX',
          menuSlug: 'corporativos',
          eventType: 'corporate',
          categoryKind: 'corporate_package',
          name: 'Evento Corporativo — Medallones de Cerdo (30 invitados)',
          subtitle: 'L. 340 / invitado',
          details: [
            '30 invitados · Vajilla de loza blanca',
            'Guarniciones: Puré de Papa Sedoso + Ensalada Waldorf Ejecutiva',
            'Complemento: Torreja Tradicional Ejecutiva (+L. 60/p.p.)',
            'Atención de Sala (Mesero Ejecutivo) L. 1,000',
          ],
          quantity: 1,
          unitPrice: 11200,
          servingsPax: 30,
          lineTotal: 11200,
        },
      ],
    },
    {
      id: 'seed-ord-4',
      orderCode: 'LSP-2026-0004',
      customerName: 'Familia Hernández',
      customerPhone: '9621-1900',
      eventType: 'casual',
      eventDate: '2026-12-24',
      eventTime: '18:30',
      hasCateringMobilization: true,
      locationNotes: 'Residencial Los Pinos — preparación en el lugar (30 platos)',
      status: 'confirmed',
      isShortNotice: false,
      totalAmount: 4200,
      paidAmount: 2000,
      balanceDue: 2200,
      paymentStatus: 'partial',
      kitchenStatus: 'pending',
      notes: 'Taqueada de Nochebuena (30 platos Plato #2).',
      isTestOrder: true,
      createdAt: '2026-12-12T09:00:00Z',
      items: [
        {
          id: 'si-4',
          sku: 'CAS-PLATO-2',
          menuSlug: 'eventos-casuales',
          eventType: 'casual',
          categoryKind: 'casual_plate',
          name: 'Plato #2 — 2 Tacos y 1 Gringa',
          subtitle: 'Taqueadas',
          details: ['Carnes: Res asado, Al pastor (cerdo)'],
          quantity: 30,
          unitPrice: 140,
          servingsPax: 1,
          lineTotal: 4200,
        },
      ],
    },
  ];

  const samplePayments: OpsPayment[] = [
    {
      id: 'pay-seed-1',
      orderId: 'seed-ord-1',
      amount: 500,
      method: 'transferencia_bac',
      referenceNumber: 'BAC-884210',
      paidAt: '2026-12-11T16:10:00Z',
      recordedByName: 'Administrador La Sopota',
      isVoided: false,
      notes: 'Primer abono de reserva',
    },
    {
      id: 'pay-seed-2',
      orderId: 'seed-ord-1',
      amount: 1000,
      method: 'efectivo',
      paidAt: '2026-12-14T11:30:00Z',
      recordedByName: 'Administrador La Sopota',
      isVoided: false,
      notes: 'Segundo abono en local',
    },
    {
      id: 'pay-seed-3',
      orderId: 'seed-ord-2',
      amount: 5100,
      method: 'transferencia_ficohsa',
      referenceNumber: 'FIC-902114',
      paidAt: '2026-12-12T10:00:00Z',
      recordedByName: 'Administrador La Sopota',
      isVoided: false,
      notes: 'Cancelación total anticipada',
    },
    {
      id: 'pay-seed-4',
      orderId: 'seed-ord-4',
      amount: 2000,
      method: 'transferencia_atlantida',
      referenceNumber: 'ATL-551092',
      paidAt: '2026-12-13T18:20:00Z',
      recordedByName: 'Administrador La Sopota',
      isVoided: false,
      notes: 'Anticipo reserva taqueada',
    },
  ];

  const kdsUnits = sampleOrders
    .filter((o) => o.status === 'confirmed' || o.status === 'in_preparation')
    .flatMap((o) => buildKdsUnitsForOrder(o));

  // Marcar 2 unidades como servidas en seed para mostrar avance real
  if (kdsUnits.length > 2) {
    kdsUnits[0].isServed = true;
    kdsUnits[0].servedAt = '2026-12-24T12:15:00Z';
  }

  return { orders: sampleOrders, payments: samplePayments, kdsUnits };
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
      const seeded = createInitialSandboxSeed();
      localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(seeded.orders));
      localStorage.setItem(STORAGE_PAYMENTS_KEY, JSON.stringify(seeded.payments));
      localStorage.setItem(STORAGE_KDS_KEY, JSON.stringify(seeded.kdsUnits));
      return seeded;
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
    return createInitialSandboxSeed();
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

interface OpsStoreState {
  orders: OpsOrder[];
  payments: OpsPayment[];
  kdsUnits: KdsProductionUnit[];
  syncFromStorage: () => void;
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
  updateOrder: (orderId: string, updates: Partial<OpsOrder>) => void;
  cancelOrder: (orderId: string, reason?: string) => void;
  deleteOrder: (orderId: string) => void;
  cleanSandboxData: () => { ordersDeleted: number };
}

const initial = hydrateState();

export const useOpsStore = create<OpsStoreState>((set, get) => ({
  orders: initial.orders,
  payments: initial.payments,
  kdsUnits: initial.kdsUnits,

  syncFromStorage: () => {
    const fresh = hydrateState();
    set(fresh);
  },

  approveOrder: (orderId) => {
    const state = get();
    const target = state.orders.find((o) => o.id === orderId);
    if (!target) return;

    const updatedOrders = state.orders.map((o) =>
      o.id === orderId ? { ...o, status: 'approved' as OrderStatus, denialReason: undefined } : o,
    );

    // Asegura bandejas en KDS si aún no existen para que cocina pueda planificar
    const hasUnits = state.kdsUnits.some((u) => u.orderId === orderId);
    const updatedKds = hasUnits
      ? state.kdsUnits
      : [...state.kdsUnits, ...buildKdsUnitsForOrder({ ...target, status: 'approved' })];

    persistAll(updatedOrders, state.payments, updatedKds);
    set({ orders: updatedOrders, kdsUnits: updatedKds });
  },

  denyOrder: (orderId, reason) => {
    const state = get();
    const updatedOrders = state.orders.map((o) =>
      o.id === orderId ? { ...o, status: 'denied' as OrderStatus, denialReason: reason } : o,
    );
    const updatedKds = state.kdsUnits.filter((u) => u.orderId !== orderId);
    persistAll(updatedOrders, state.payments, updatedKds);
    set({ orders: updatedOrders, kdsUnits: updatedKds });
  },

  markOrderDelivered: (orderId) => {
    const state = get();
    const updatedOrders = state.orders.map((o) =>
      o.id === orderId ? { ...o, status: 'delivered' as OrderStatus, kitchenStatus: 'ready' as const } : o,
    );
    persistAll(updatedOrders, state.payments, state.kdsUnits);
    set({ orders: updatedOrders });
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
      items: [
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

    return { previousServed: unit.isServed, unitLabel: `${unit.customerName} · ${unit.unitLabel}` };
  },

  updateOrder: (orderId, updates) => {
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

    // Si cambió fecha, hora o nombre del cliente, mantener sincronizado el tablero de cocina KDS
    let updatedKds = state.kdsUnits;
    if (updates.eventDate || updates.eventTime || updates.customerName) {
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
    set({ orders: updatedOrders, kdsUnits: updatedKds });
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
  },

  deleteOrder: (orderId) => {
    const state = get();
    const updatedOrders = state.orders.filter((o) => o.id !== orderId);
    const updatedPayments = state.payments.filter((p) => p.orderId !== orderId);
    const updatedKds = state.kdsUnits.filter((u) => u.orderId !== orderId);
    persistAll(updatedOrders, updatedPayments, updatedKds);
    set({ orders: updatedOrders, payments: updatedPayments, kdsUnits: updatedKds });
  },

  cleanSandboxData: () => {
    const state = get();
    const keptOrders = state.orders.filter((o) => !o.isTestOrder);
    const keptIds = new Set(keptOrders.map((o) => o.id));
    const keptPayments = state.payments.filter((p) => keptIds.has(p.orderId));
    const keptKds = state.kdsUnits.filter((u) => keptIds.has(u.orderId));
    const ordersDeleted = state.orders.length - keptOrders.length;

    persistAll(keptOrders, keptPayments, keptKds);
    set({ orders: keptOrders, payments: keptPayments, kdsUnits: keptKds });
    return { ordersDeleted };
  },
}));
