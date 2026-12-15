import { describe, expect, it } from 'vitest';
import { useQuotesStore } from '../quotesStore';
import { useOpsStore } from '../../store/opsStore';
import { useDynamicCatalogStore } from '@/lib/dynamicCatalogStore';

describe('Fase 4 — Cotizador Flexible 1-Clic y Catálogo Dinámico (Estilo Shopify)', () => {
  it('guarda cotización con ítems personalizados + precio negociado + ISV 15% y convierte en Pedido + KDS en 1 clic', () => {
    const saved = useQuotesStore.getState().saveQuote({
      customerName: 'Empresa Test S.A.',
      customerPhone: '9808-7101',
      companyName: 'Test Corp',
      eventType: 'corporate',
      eventTitle: 'Cena Anual 20 Invitados',
      eventDate: '2026-12-22',
      eventTime: '19:30',
      guestCount: 20,
      hasCateringMobilization: true,
      locationNotes: 'Hotel Plaza Comayagua',
      applyIsv: true,
      isvRate: 0.15,
      pdfThemeDefault: 'light',
      status: 'approved',
      termsNotes: '50% anticipo.',
      isTestQuote: true,
      items: [
        {
          id: 't1',
          sectionGroup: 'I. Menú Principal',
          customName: 'Suprema de Pollo (Precio Negociado)',
          pricingUnit: 'persona',
          quantity: 20,
          catalogUnitPrice: 250,
          unitPriceOverride: 230, // descuento negociado
          isCustomItem: false,
        },
        {
          id: 't2',
          sectionGroup: 'III. Logística',
          customName: 'Alquiler de Cristalería y Transporte',
          pricingUnit: 'evento',
          quantity: 1,
          catalogUnitPrice: null,
          unitPriceOverride: 1400,
          isCustomItem: true,
        },
      ],
    });

    // 20*230 = 4600 + 1400 = 6000; ISV 15% = 900; Total = 6900
    expect(saved.subtotal).toBe(6000);
    expect(saved.isvAmount).toBe(900);
    expect(saved.totalAmount).toBe(6900);

    const newOrder = useOpsStore.getState().createOrderFromQuote({
      quoteCode: saved.quoteCode,
      customerName: saved.customerName,
      customerPhone: saved.customerPhone,
      eventType: saved.eventType,
      eventTitle: saved.eventTitle,
      eventDate: saved.eventDate,
      eventTime: saved.eventTime,
      guestCount: saved.guestCount,
      hasCateringMobilization: saved.hasCateringMobilization,
      locationNotes: saved.locationNotes,
      items: saved.items,
      applyIsv: saved.applyIsv,
      subtotal: saved.subtotal,
      isvAmount: saved.isvAmount,
      totalAmount: saved.totalAmount,
      isTestOrder: true,
    });

    expect(newOrder.totalAmount).toBe(6900);
    expect(newOrder.items).toHaveLength(2);
    expect(newOrder.items[0].unitPrice).toBe(230);
    expect(useOpsStore.getState().kdsUnits.some((u) => u.orderId === newOrder.id)).toBe(true);
  });

  it('actualiza precios, reglas de venta (mínimos) y landings dinámicamente desde Pilar 3', () => {
    useDynamicCatalogStore.getState().updateProduct('NAV-CMB5-TRADICION', { price: 1650 });
    useDynamicCatalogStore.getState().updateSalesRule('boquitas-navidenas', { minQuantity: 30 });
    useDynamicCatalogStore.getState().upsertLanding({
      slug: 'Especial Mamá 2027',
      title: 'Especial Día de la Madre',
      headline: 'Celebra a Mamá con La Sopota',
      subtitle: 'Banquetes familiares.',
      heroImageUrl: '/media/campana-navidad-2026.jpg',
      ctaLabel: 'Pedir Ahora',
      menuSlug: 'navidad-2026',
      isActive: true,
    });

    const prod = useDynamicCatalogStore
      .getState()
      .products.find((p) => p.sku === 'NAV-CMB5-TRADICION');
    expect(prod?.price).toBe(1650);
    expect(useDynamicCatalogStore.getState().rulesByMenu['boquitas-navidenas'].minQuantity).toBe(30);
    expect(useDynamicCatalogStore.getState().landings.some((l) => l.slug === 'especial-mam-2027')).toBe(
      true,
    );

    // Restaurar valores oficiales
    useDynamicCatalogStore.getState().resetToOfficialDefaults();
    expect(useDynamicCatalogStore.getState().rulesByMenu['boquitas-navidenas'].minQuantity).toBe(25);
  });
});
