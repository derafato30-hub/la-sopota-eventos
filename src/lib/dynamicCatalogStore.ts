import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  ARMA_TU_CENA_EXTRAS,
  ARMA_TU_CENA_MEATS,
  BOQUITAS_CATALOG,
  CASUAL_PLATES,
  CHRISTMAS_COMBOS,
  CHRISTMAS_PERSONAL_TRAYS,
  CORPORATE_COMPLEMENTS,
  CORPORATE_LOGISTICS,
  CORPORATE_PROTEINS,
  OFFICIAL_LANDINGS,
  OFFICIAL_MENUS,
  type CampaignLandingConfig,
  type CatalogProductItem,
} from '@/data/fullCatalogData';
import type { MenuSalesRules } from '@/types/domain';

export interface EditableProductRecord {
  sku: string;
  menuSlug: string;
  groupLabel: string;
  name: string;
  description?: string;
  price: number;
  compareAtPrice?: number;
  isAvailable: boolean;
  pricingUnit: CatalogProductItem['pricingUnit'];
  servingsPax?: number;
}

function buildInitialProducts(): EditableProductRecord[] {
  const list: EditableProductRecord[] = [];

  for (const p of CHRISTMAS_PERSONAL_TRAYS) {
    list.push({
      sku: p.sku,
      menuSlug: 'navidad-2026',
      groupLabel: 'Cenas Personales',
      name: p.name,
      description: p.description,
      price: p.price,
      isAvailable: true,
      pricingUnit: p.pricingUnit,
      servingsPax: p.servingsPax,
    });
  }
  for (const c of CHRISTMAS_COMBOS) {
    list.push({
      sku: c.sku,
      menuSlug: 'navidad-2026',
      groupLabel: c.subGroup ?? 'Combos Familiares',
      name: c.name,
      description: c.description,
      price: c.price,
      compareAtPrice: c.compareAtPrice,
      isAvailable: true,
      pricingUnit: c.pricingUnit,
      servingsPax: c.servingsPax,
    });
  }
  for (const m of ARMA_TU_CENA_MEATS) {
    list.push({
      sku: m.sku,
      menuSlug: 'navidad-2026',
      groupLabel: 'Arma Tu Cena — Carnes y Aves',
      name: m.name,
      price: m.price,
      isAvailable: true,
      pricingUnit: m.pricingUnit,
      servingsPax: m.servingsPax,
    });
  }
  for (const e of ARMA_TU_CENA_EXTRAS) {
    list.push({
      sku: e.sku,
      menuSlug: 'navidad-2026',
      groupLabel: 'Extras Navideños',
      name: e.name,
      price: e.price,
      isAvailable: true,
      pricingUnit: e.pricingUnit,
    });
  }
  for (const cp of CORPORATE_PROTEINS) {
    list.push({
      sku: cp.sku,
      menuSlug: 'corporativos',
      groupLabel: 'Corporativo — Proteínas (p.p.)',
      name: cp.name,
      description: cp.description,
      price: cp.price,
      isAvailable: true,
      pricingUnit: 'persona',
    });
  }
  for (const cc of CORPORATE_COMPLEMENTS) {
    list.push({
      sku: cc.sku,
      menuSlug: 'corporativos',
      groupLabel: 'Corporativo — Complementos (p.p.)',
      name: cc.name,
      description: cc.detail,
      price: cc.pricePerGuest,
      isAvailable: true,
      pricingUnit: 'persona',
    });
  }
  for (const cl of CORPORATE_LOGISTICS) {
    list.push({
      sku: cl.sku,
      menuSlug: 'corporativos',
      groupLabel: 'Corporativo — Logística',
      name: cl.name,
      description: cl.detail,
      price: cl.price,
      isAvailable: true,
      pricingUnit: 'evento',
    });
  }
  for (const cas of CASUAL_PLATES) {
    list.push({
      sku: cas.sku,
      menuSlug: 'eventos-casuales',
      groupLabel: cas.subGroup ?? 'Eventos Casuales',
      name: cas.name,
      description: cas.description,
      price: cas.price,
      isAvailable: true,
      pricingUnit: 'plato',
      servingsPax: 1,
    });
  }
  for (const b of BOQUITAS_CATALOG) {
    list.push({
      sku: b.sku,
      menuSlug: 'boquitas-navidenas',
      groupLabel: `Boquitas ${b.group}`,
      name: b.name,
      price: b.price,
      isAvailable: true,
      pricingUnit: 'unidad',
    });
  }

  return list;
}

function buildInitialRules(): Record<string, MenuSalesRules> {
  const map: Record<string, MenuSalesRules> = {};
  for (const m of OFFICIAL_MENUS) {
    map[m.slug] = { ...m.rules };
  }
  return map;
}

export interface ManagedLanding extends CampaignLandingConfig {
  isActive: boolean;
}

function buildInitialLandings(): ManagedLanding[] {
  return Object.values(OFFICIAL_LANDINGS).map((l) => ({ ...l, isActive: true }));
}

interface DynamicCatalogState {
  products: EditableProductRecord[];
  rulesByMenu: Record<string, MenuSalesRules>;
  landings: ManagedLanding[];
  updateProduct: (sku: string, patch: Partial<Pick<EditableProductRecord, 'name' | 'description' | 'price' | 'compareAtPrice' | 'isAvailable'>>) => void;
  updateSalesRule: (menuSlug: string, patch: Partial<MenuSalesRules>) => void;
  upsertLanding: (landing: ManagedLanding) => void;
  toggleLandingActive: (slug: string) => void;
  resetToOfficialDefaults: () => void;
}

export const useDynamicCatalogStore = create<DynamicCatalogState>()(
  persist(
    (set) => ({
      products: buildInitialProducts(),
      rulesByMenu: buildInitialRules(),
      landings: buildInitialLandings(),

      updateProduct: (sku, patch) =>
        set((state) => ({
          products: state.products.map((p) => (p.sku === sku ? { ...p, ...patch } : p)),
        })),

      updateSalesRule: (menuSlug, patch) =>
        set((state) => {
          const existing = state.rulesByMenu[menuSlug];
          if (!existing) return state;
          return {
            rulesByMenu: {
              ...state.rulesByMenu,
              [menuSlug]: { ...existing, ...patch },
            },
          };
        }),

      upsertLanding: (landing) =>
        set((state) => {
          const cleanSlug = landing.slug
            .toLowerCase()
            .replace(/[^a-z0-9-]+/g, '-')
            .replace(/^-|-$/g, '');
          const normalized = { ...landing, slug: cleanSlug };
          const exists = state.landings.some((l) => l.slug === cleanSlug);
          return {
            landings: exists
              ? state.landings.map((l) => (l.slug === cleanSlug ? normalized : l))
              : [normalized, ...state.landings],
          };
        }),

      toggleLandingActive: (slug) =>
        set((state) => ({
          landings: state.landings.map((l) =>
            l.slug === slug ? { ...l, isActive: !l.isActive } : l,
          ),
        })),

      resetToOfficialDefaults: () =>
        set({
          products: buildInitialProducts(),
          rulesByMenu: buildInitialRules(),
          landings: buildInitialLandings(),
        }),
    }),
    { name: 'lasopota_dynamic_catalog_v1' },
  ),
);
