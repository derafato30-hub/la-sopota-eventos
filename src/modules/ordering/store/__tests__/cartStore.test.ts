import { beforeEach, describe, expect, it } from 'vitest';
import { useCartStore } from '../cartStore';

describe('Carrito Unificado (Zustand) — Pilar 2', () => {
  beforeEach(() => {
    useCartStore.getState().clearCart();
  });

  it('suma correctamente combos con recargos Premium y actualiza cantidades', () => {
    useCartStore.getState().addItem({
      sku: 'NAV-CMB5-TRADICION',
      menuSlug: 'navidad-2026',
      eventType: 'seasonal',
      categoryKind: 'christmas_combo',
      name: 'Tradición Hondureña (Cerdo)',
      details: ['Arroz navideño (+L. 50 Premium)', 'Ensalada Waldorf (+L. 50 Premium)'],
      quantity: 1,
      unitPrice: 1590,
      surchargePerUnit: 100,
      servingsPax: 5,
    });

    const items = useCartStore.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0].lineTotal).toBe(1690);

    useCartStore.getState().updateQuantity(items[0].id, 2);
    expect(useCartStore.getState().items[0].lineTotal).toBe(3380);
  });

  it('controla boquitas por SKU y elimina automáticamente cuando llega a 0', () => {
    useCartStore.getState().setBoquitaQuantity('BOQ-DEDITOS', 'Deditos de queso', 20, 15);
    useCartStore.getState().setBoquitaQuantity('BOQ-FLAN', 'Shot de flan', 20, 10);

    const totalUnits = useCartStore
      .getState()
      .items.reduce((sum, i) => sum + i.quantity, 0);
    const totalMoney = useCartStore
      .getState()
      .items.reduce((sum, i) => sum + i.lineTotal, 0);

    expect(totalUnits).toBe(25);
    expect(totalMoney).toBe(500);

    useCartStore.getState().setBoquitaQuantity('BOQ-FLAN', 'Shot de flan', 20, 0);
    expect(useCartStore.getState().items).toHaveLength(1);
  });
});
