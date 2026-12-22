import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { EventType } from '@/types/domain';
import { calculateTorrejasPricing, roundMoney, TORREJAS_SKU } from '@/lib/pricing';

export interface CartItem {
  id: string;
  sku: string;
  menuSlug: string;
  eventType: EventType;
  categoryKind: 'christmas_personal' | 'christmas_combo' | 'christmas_alacarte' | 'boquita' | 'corporate_package' | 'casual_plate';
  name: string;
  subtitle?: string;
  details: string[];
  quantity: number;
  unitPrice: number;
  surchargePerUnit?: number;
  servingsPax?: number;
  lineTotal: number;
  meta?: Record<string, unknown>;
}

interface CartState {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'id' | 'lineTotal'>) => void;
  setBoquitaQuantity: (sku: string, name: string, unitPrice: number, quantity: number) => void;
  updateQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (newItem) =>
        set((state) => {
          // Si es un ítem simple con mismo SKU y mismos detalles exactos, sumamos cantidad
          const detailsKey = newItem.details.join('|');
          const existing = state.items.find(
            (it) =>
              it.sku === newItem.sku &&
              it.details.join('|') === detailsKey &&
              it.categoryKind !== 'corporate_package',
          );

          if (existing) {
            const nextQty = existing.quantity + newItem.quantity;
            return {
              items: state.items.map((it) =>
                it.id === existing.id
                  ? {
                      ...it,
                      quantity: nextQty,
                      lineTotal: roundMoney((it.unitPrice + (it.surchargePerUnit ?? 0)) * nextQty),
                    }
                  : it,
              ),
            };
          }

          const id = `${newItem.sku}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const lineTotal = roundMoney(
            (newItem.unitPrice + (newItem.surchargePerUnit ?? 0)) * newItem.quantity,
          );
          return {
            items: [...state.items, { ...newItem, id, lineTotal }],
          };
        }),

      setBoquitaQuantity: (sku, name, unitPrice, quantity) =>
        set((state) => {
          const cleanQty = Math.max(0, Math.floor(quantity));
          const existing = state.items.find((it) => it.sku === sku && it.categoryKind === 'boquita');

          if (cleanQty === 0) {
            return { items: state.items.filter((it) => !(it.sku === sku && it.categoryKind === 'boquita')) };
          }

          const isTorrejas = sku === TORREJAS_SKU;
          const torrejasCalc = isTorrejas ? calculateTorrejasPricing(cleanQty, unitPrice) : null;
          const computedUnitPrice = torrejasCalc ? torrejasCalc.effectiveUnitPrice : unitPrice;
          const computedLineTotal = torrejasCalc ? torrejasCalc.lineTotal : roundMoney(unitPrice * cleanQty);
          const computedDetails = torrejasCalc ? [torrejasCalc.tierLabel] : [`L. ${unitPrice} c/u`];

          if (existing) {
            return {
              items: state.items.map((it) =>
                it.id === existing.id
                  ? {
                      ...it,
                      quantity: cleanQty,
                      unitPrice: computedUnitPrice,
                      lineTotal: computedLineTotal,
                      details: computedDetails,
                    }
                  : it,
              ),
            };
          }

          return {
            items: [
              ...state.items,
              {
                id: `${sku}-boq`,
                sku,
                menuSlug: 'boquitas-navidenas',
                eventType: 'boquitas',
                categoryKind: 'boquita',
                name,
                subtitle: isTorrejas ? 'Torrejas (Mín. 6)' : 'Boquita Navideña',
                details: computedDetails,
                quantity: cleanQty,
                unitPrice: computedUnitPrice,
                lineTotal: computedLineTotal,
              },
            ],
          };
        }),

      updateQuantity: (id, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((it) => it.id !== id) };
          }
          return {
            items: state.items.map((it) => {
              if (it.id !== id) return it;
              if (it.sku === TORREJAS_SKU) {
                const t = calculateTorrejasPricing(quantity);
                return {
                  ...it,
                  quantity,
                  unitPrice: t.effectiveUnitPrice,
                  lineTotal: t.lineTotal,
                  details: [t.tierLabel],
                };
              }
              return {
                ...it,
                quantity,
                lineTotal: roundMoney((it.unitPrice + (it.surchargePerUnit ?? 0)) * quantity),
              };
            }),
          };
        }),

      removeItem: (id) => set((state) => ({ items: state.items.filter((it) => it.id !== id) })),
      clearCart: () => set({ items: [] }),
    }),
    {
      name: 'lasopota_cart_v1',
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);
