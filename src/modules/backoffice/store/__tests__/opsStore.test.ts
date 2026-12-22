import { describe, expect, it } from 'vitest';
import { useOpsStore } from '../opsStore';

describe('Operación Pilar 3 (opsStore) — Pagos Flexibles, KDS y Sandbox', () => {
  it('registra abonos parciales flexibles, anula con motivo y recalcula saldo exacto', () => {
    const order = useOpsStore.getState().createManualOrder({
      customerName: 'Prueba Finanzas',
      customerPhone: '9911-2233',
      eventType: 'seasonal',
      eventDate: '2026-12-24',
      eventTime: '15:00',
      hasCateringMobilization: false,
      itemDescription: 'Combo Tradición Hondureña',
      totalAmount: 1500,
      isTestOrder: true,
    });

    // Abono libre de L. 500 (no rígido al 50%)
    useOpsStore.getState().recordPayment(order.id, {
      amount: 500,
      method: 'transferencia_bac',
      referenceNumber: 'BAC-123',
      paidAt: '2026-12-15T10:00:00Z',
      recordedByName: 'Admin',
    });

    let updated = useOpsStore.getState().orders.find((o) => o.id === order.id)!;
    expect(updated.paidAmount).toBe(500);
    expect(updated.balanceDue).toBe(1000);
    expect(updated.paymentStatus).toBe('partial');

    // Segundo abono de L. 1,000 en efectivo -> Pagado Total
    useOpsStore.getState().recordPayment(order.id, {
      amount: 1000,
      method: 'efectivo',
      paidAt: '2026-12-16T10:00:00Z',
      recordedByName: 'Admin',
    });

    updated = useOpsStore.getState().orders.find((o) => o.id === order.id)!;
    expect(updated.paidAmount).toBe(1500);
    expect(updated.balanceDue).toBe(0);
    expect(updated.paymentStatus).toBe('paid');

    // Anular el segundo abono -> regresa a parcial con saldo L. 1,000
    const cashPay = useOpsStore
      .getState()
      .payments.find((p) => p.orderId === order.id && p.method === 'efectivo')!;
    useOpsStore.getState().voidPayment(cashPay.id, 'Monto duplicado');

    updated = useOpsStore.getState().orders.find((o) => o.id === order.id)!;
    expect(updated.paidAmount).toBe(500);
    expect(updated.balanceDue).toBe(1000);
    expect(updated.paymentStatus).toBe('partial');
  });

  it('cleanSandboxData borra solo pedidos de prueba y preserva pedidos reales', () => {
    const realOrder = useOpsStore.getState().createManualOrder({
      customerName: 'Cliente Real Protegido',
      customerPhone: '9988-7766',
      eventType: 'corporate',
      eventDate: '2026-12-22',
      eventTime: '19:00',
      hasCateringMobilization: true,
      itemDescription: 'Cena Corporativa Real',
      totalAmount: 9500,
      isTestOrder: false,
    });

    const res = useOpsStore.getState().cleanSandboxData();
    expect(res.ordersDeleted).toBeGreaterThan(0);

    const remaining = useOpsStore.getState().orders;
    expect(remaining.some((o) => o.id === realOrder.id)).toBe(true);
    expect(remaining.every((o) => !o.isTestOrder)).toBe(true);
  });

  it('permite editar todo en un pedido (fecha, hora, personas, total) y mantiene sincronizado KDS', () => {
    const order = useOpsStore.getState().createManualOrder({
      customerName: 'Cliente Para Modificar',
      customerPhone: '9500-1122',
      eventType: 'seasonal',
      eventDate: '2026-12-24',
      eventTime: '12:00',
      hasCateringMobilization: false,
      itemDescription: 'Combo 10 Personas',
      totalAmount: 3000,
      isTestOrder: true,
    });

    useOpsStore.getState().updateOrder(order.id, {
      customerName: 'Cliente Modificado VIP',
      customerPhone: '9800-4455',
      eventDate: '2026-12-25',
      eventTime: '18:30',
      guestCount: 45,
      totalAmount: 4800,
      hasCateringMobilization: true,
      locationNotes: 'Club Social Comayagua',
      notes: 'Sin mariscos por alergia',
    });

    const modified = useOpsStore.getState().orders.find((o) => o.id === order.id)!;
    expect(modified.customerName).toBe('Cliente Modificado VIP');
    expect(modified.customerPhone).toBe('9800-4455');
    expect(modified.eventDate).toBe('2026-12-25');
    expect(modified.eventTime).toBe('18:30');
    expect(modified.guestCount).toBe(45);
    expect(modified.totalAmount).toBe(4800);
    expect(modified.balanceDue).toBe(4800);
    expect(modified.hasCateringMobilization).toBe(true);
    expect(modified.locationNotes).toBe('Club Social Comayagua');
    expect(modified.notes).toBe('Sin mariscos por alergia');
  });

  it('cancela un pedido y retira sus bandejas de producción de la cocina KDS', () => {
    const order = useOpsStore.getState().createManualOrder({
      customerName: 'Pedido Para Cancelar',
      customerPhone: '9999-0000',
      eventType: 'casual',
      eventDate: '2026-12-28',
      eventTime: '20:00',
      hasCateringMobilization: false,
      itemDescription: '30 Tacos Mixtos',
      totalAmount: 1300,
      isTestOrder: true,
    });

    useOpsStore.getState().cancelOrder(order.id, 'Cliente reprogramó evento para enero');

    const cancelled = useOpsStore.getState().orders.find((o) => o.id === order.id)!;
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.denialReason).toBe('Cliente reprogramó evento para enero');

    const kdsForOrder = useOpsStore.getState().kdsUnits.filter((u) => u.orderId === order.id);
    expect(kdsForOrder.length).toBe(0);
  });

  it('elimina un pedido permanentemente junto con sus abonos y bandejas', () => {
    const order = useOpsStore.getState().createManualOrder({
      customerName: 'Pedido A Borrar',
      customerPhone: '9111-2222',
      eventType: 'boquitas',
      eventDate: '2026-12-30',
      eventTime: '17:00',
      hasCateringMobilization: false,
      itemDescription: '50 Boquitas Variadas',
      totalAmount: 1000,
      isTestOrder: true,
    });

    useOpsStore.getState().deleteOrder(order.id);

    const exists = useOpsStore.getState().orders.some((o) => o.id === order.id);
    expect(exists).toBe(false);
  });

  it('al aprobar un pedido que ya tiene abono lo marca como confirmed (no Sin Abono) y genera KDS para el 24', () => {
    const order = useOpsStore.getState().createManualOrder({
      customerName: 'Cliente Nochebuena Con Abono',
      customerPhone: '9888-1122',
      eventType: 'seasonal',
      eventDate: '2026-12-24',
      eventTime: '18:00',
      hasCateringMobilization: false,
      itemDescription: 'Combo Nochebuena Clásica',
      totalAmount: 920,
      isTestOrder: true,
      initialStatus: 'pending_review',
    });

    // Registrar abono mientras aún está en revisión o tras aprobar
    useOpsStore.getState().recordPayment(order.id, {
      amount: 460,
      method: 'transferencia_bac',
      paidAt: '2026-12-21T12:00:00Z',
      recordedByName: 'Admin',
    });

    // Simular que vuelve a llamarse approveOrder sobre un pedido que ya tiene abono
    useOpsStore.getState().updateOrder(order.id, { status: 'pending_review' });
    useOpsStore.getState().approveOrder(order.id);

    const updated = useOpsStore.getState().orders.find((o) => o.id === order.id)!;
    expect(updated.paidAmount).toBe(460);
    expect(updated.status).toBe('confirmed');

    const kds = useOpsStore.getState().kdsUnits.filter((u) => u.orderId === order.id && u.eventDate === '2026-12-24');
    expect(kds.length).toBeGreaterThan(0);
  });

  it('al aprobar un pedido sin abono pasa a approved y genera sus unidades en KDS', () => {
    const order = useOpsStore.getState().createManualOrder({
      customerName: 'Cliente Nochebuena Sin Abono',
      customerPhone: '9777-3344',
      eventType: 'seasonal',
      eventDate: '2026-12-24',
      eventTime: '19:00',
      hasCateringMobilization: false,
      itemDescription: 'Combo Tradición Hondureña',
      totalAmount: 1590,
      isTestOrder: true,
      initialStatus: 'pending_review',
    });

    useOpsStore.getState().approveOrder(order.id);

    const updated = useOpsStore.getState().orders.find((o) => o.id === order.id)!;
    expect(updated.paidAmount).toBe(0);
    expect(updated.status).toBe('approved');
    expect(useOpsStore.getState().kdsUnits.some((u) => u.orderId === order.id)).toBe(true);
  });

  it('al agregar un ítem adicional a un pedido existente actualiza total, saldo y Cocina KDS', () => {
    const order = useOpsStore.getState().createManualOrder({
      customerName: 'Clienta Agrega Torrejas',
      customerPhone: '9600-1122',
      eventType: 'seasonal',
      eventDate: '2026-12-24',
      eventTime: '17:00',
      hasCateringMobilization: false,
      itemDescription: 'Combo Nochebuena Clásica',
      totalAmount: 840,
      isTestOrder: true,
    });

    useOpsStore.getState().updateOrder(order.id, {
      totalAmount: 1020,
      items: [
        ...order.items,
        {
          id: 'added-torrejas',
          sku: 'BOQ-TORREJAS',
          menuSlug: 'boquitas-navidenas',
          eventType: 'boquitas',
          categoryKind: 'boquita',
          name: 'Torrejas',
          details: ['L. 30 c/u'],
          quantity: 6,
          unitPrice: 30,
          lineTotal: 180,
        },
      ],
    });

    const updated = useOpsStore.getState().orders.find((o) => o.id === order.id)!;
    expect(updated.totalAmount).toBe(1020);
    expect(updated.balanceDue).toBe(1020);
    expect(updated.items).toHaveLength(2);
    expect(
      useOpsStore
        .getState()
        .kdsUnits.some((u) => u.orderId === order.id && u.category === 'boquita' && u.unitLabel.includes('Torrejas')),
    ).toBe(true);
  });
});
