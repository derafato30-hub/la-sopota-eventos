import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from './supabase';
import { fixMojibake } from './encoding';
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

async function pushProductToSupabase(
  sku: string,
  patch: Partial<Pick<EditableProductRecord, 'name' | 'description' | 'price' | 'compareAtPrice' | 'isAvailable'>>,
): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return null;

    const payload: Record<string, unknown> = {};
    if (patch.name !== undefined) payload.name = patch.name;
    if (patch.description !== undefined) payload.description = patch.description;
    if (patch.price !== undefined) payload.price = patch.price;
    if (patch.compareAtPrice !== undefined) payload.compare_at_price = patch.compareAtPrice ?? null;
    if (patch.isAvailable !== undefined) payload.is_active = patch.isAvailable;

    if (Object.keys(payload).length === 0) return null;
    const { error } = await supabase.from('products').update(payload).eq('sku', sku);
    if (error) {
      console.warn('[Catalog] Error al actualizar producto en Supabase:', error.message);
      return error.message;
    }
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : 'Error de red';
  }
}

async function pushSalesRuleToSupabase(
  menuSlug: string,
  rule: MenuSalesRules,
): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return null;

    const { data: menuRow } = await supabase
      .from('menus')
      .select('id')
      .eq('slug', menuSlug)
      .maybeSingle();
    if (!menuRow?.id) return null;

    const extraConfig: Record<string, unknown> = {};
    if (rule.comboSidesMode) extraConfig.comboSidesMode = rule.comboSidesMode;
    if (rule.comboSidesLimit !== undefined) extraConfig.comboSidesLimit = rule.comboSidesLimit;

    const { error } = await supabase
      .from('menu_sales_rules')
      .update({
        min_quantity: rule.minQuantity,
        onsite_threshold_qty: rule.onsiteThresholdQty ?? null,
        onsite_mobilization_notice: rule.onsiteMobilizationNotice ?? null,
        short_notice_days: rule.shortNoticeDays,
        combo_20_tray_label: rule.combo20TrayLabel,
        extra_config: extraConfig,
      })
      .eq('menu_id', menuRow.id);

    if (error) {
      console.warn('[Catalog] Error al actualizar regla en Supabase:', error.message);
      return error.message;
    }
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : 'Error de red';
  }
}

async function pushLandingToSupabase(landing: ManagedLanding): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return null;

    const { data: menuRow } = await supabase
      .from('menus')
      .select('id')
      .eq('slug', landing.menuSlug)
      .maybeSingle();

    const { error } = await supabase
      .from('campaign_landings')
      .upsert(
        {
          slug: landing.slug,
          title: landing.title,
          headline: landing.headline,
          subtitle: landing.subtitle,
          hero_image_url: landing.heroImageUrl,
          cta_label: landing.ctaLabel,
          menu_id: menuRow?.id ?? null,
          is_active: landing.isActive,
        },
        { onConflict: 'slug' },
      );

    if (error) {
      console.warn('[Catalog] Error al guardar landing en Supabase:', error.message);
      return error.message;
    }
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : 'Error de red';
  }
}

interface DynamicCatalogState {
  products: EditableProductRecord[];
  rulesByMenu: Record<string, MenuSalesRules>;
  landings: ManagedLanding[];
  syncError: string | null;
  syncFromSupabase: () => Promise<void>;
  updateProduct: (sku: string, patch: Partial<Pick<EditableProductRecord, 'name' | 'description' | 'price' | 'compareAtPrice' | 'isAvailable'>>) => void;
  updateSalesRule: (menuSlug: string, patch: Partial<MenuSalesRules>) => void;
  upsertLanding: (landing: ManagedLanding) => void;
  toggleLandingActive: (slug: string) => void;
  resetToOfficialDefaults: () => void;
}

export const useDynamicCatalogStore = create<DynamicCatalogState>()(
  persist(
    (set, get) => ({
      products: buildInitialProducts(),
      rulesByMenu: buildInitialRules(),
      landings: buildInitialLandings(),
      syncError: null,

      syncFromSupabase: async () => {
        if (!supabase) return;
        try {
          // 1. Productos (precios, nombres, disponibilidad)
          const { data: prodRows, error: prodErr } = await supabase
            .from('products')
            .select('sku, name, description, price, compare_at_price, is_active');

          if (!prodErr && prodRows && prodRows.length > 0) {
            const dbBySku = new Map(prodRows.map((r) => [r.sku as string, r]));
            set((state) => ({
              products: state.products.map((p) => {
                const db = dbBySku.get(p.sku);
                if (!db) return p;
                return {
                  ...p,
                  name: fixMojibake((db.name as string) ?? p.name),
                  description: db.description ? fixMojibake(db.description as string) : p.description,
                  price: Number(db.price ?? p.price),
                  compareAtPrice:
                    db.compare_at_price !== null && db.compare_at_price !== undefined
                      ? Number(db.compare_at_price)
                      : undefined,
                  isAvailable: db.is_active !== undefined ? Boolean(db.is_active) : p.isAvailable,
                };
              }),
              syncError: null,
            }));
          }

          // 2. Reglas de venta por menú
          const { data: menuRows } = await supabase.from('menus').select('id, slug');
          const { data: ruleRows } = await supabase.from('menu_sales_rules').select('*');
          if (menuRows && ruleRows && ruleRows.length > 0) {
            const slugById = new Map(menuRows.map((m) => [m.id as string, m.slug as string]));
            const nextRules = { ...get().rulesByMenu };
            for (const r of ruleRows) {
              const slug = slugById.get(r.menu_id as string);
              if (!slug || !nextRules[slug]) continue;
              const extra = (r.extra_config ?? {}) as Record<string, unknown>;
              nextRules[slug] = {
                ...nextRules[slug],
                minQuantity:
                  r.min_quantity !== null && r.min_quantity !== undefined
                    ? Number(r.min_quantity)
                    : nextRules[slug].minQuantity,
                onsiteThresholdQty:
                  r.onsite_threshold_qty !== null && r.onsite_threshold_qty !== undefined
                    ? Number(r.onsite_threshold_qty)
                    : nextRules[slug].onsiteThresholdQty,
                onsiteMobilizationNotice:
                  r.onsite_mobilization_notice
                    ? fixMojibake(r.onsite_mobilization_notice as string)
                    : nextRules[slug].onsiteMobilizationNotice,
                shortNoticeDays:
                  r.short_notice_days !== null && r.short_notice_days !== undefined
                    ? Number(r.short_notice_days)
                    : nextRules[slug].shortNoticeDays,
                combo20TrayLabel:
                  r.combo_20_tray_label
                    ? fixMojibake(r.combo_20_tray_label as string)
                    : nextRules[slug].combo20TrayLabel,
                comboSidesMode:
                  extra.comboSidesMode === 'strict_by_group' || extra.comboSidesMode === 'flexible_total'
                    ? extra.comboSidesMode
                    : nextRules[slug].comboSidesMode,
                comboSidesLimit:
                  typeof extra.comboSidesLimit === 'number'
                    ? extra.comboSidesLimit
                    : nextRules[slug].comboSidesLimit,
              };
            }
            set({ rulesByMenu: nextRules });
          }

          // 3. Landings de campaña
          const { data: landingRows } = await supabase.from('campaign_landings').select('*');
          if (menuRows && landingRows && landingRows.length > 0) {
            const slugById = new Map(menuRows.map((m) => [m.id as string, m.slug as string]));
            const mapped: ManagedLanding[] = landingRows.map((l) => ({
              slug: String(l.slug),
              title: fixMojibake(String(l.title)),
              headline: fixMojibake(String(l.headline)),
              subtitle: fixMojibake(String(l.subtitle ?? '')),
              heroImageUrl: String(l.hero_image_url ?? '/media/campana-navidad-2026.jpg'),
              ctaLabel: fixMojibake(String(l.cta_label ?? 'Armar Mi Pedido Ahora')),
              menuSlug: (slugById.get(l.menu_id as string) ?? 'navidad-2026') as ManagedLanding['menuSlug'],
              isActive: l.is_active !== undefined ? Boolean(l.is_active) : true,
            }));
            set((state) => {
              const merged = [...mapped];
              for (const localL of state.landings) {
                if (!merged.some((m) => m.slug === localL.slug)) {
                  merged.push(localL);
                }
              }
              return { landings: merged };
            });
          }
        } catch (err) {
          console.warn('[Catalog] No se pudo sincronizar desde Supabase:', err);
        }
      },

      updateProduct: (sku, patch) => {
        set((state) => ({
          products: state.products.map((p) => (p.sku === sku ? { ...p, ...patch } : p)),
        }));
        void pushProductToSupabase(sku, patch).then((err) => {
          if (err) set({ syncError: err });
        });
      },

      updateSalesRule: (menuSlug, patch) => {
        set((state) => {
          const existing = state.rulesByMenu[menuSlug];
          if (!existing) return state;
          return {
            rulesByMenu: {
              ...state.rulesByMenu,
              [menuSlug]: { ...existing, ...patch },
            },
          };
        });
        const updatedRule = get().rulesByMenu[menuSlug];
        if (updatedRule) {
          void pushSalesRuleToSupabase(menuSlug, updatedRule).then((err) => {
            if (err) set({ syncError: err });
          });
        }
      },

      upsertLanding: (landing) => {
        const cleanSlug = landing.slug
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-|-$/g, '');
        const normalized = { ...landing, slug: cleanSlug };
        set((state) => {
          const exists = state.landings.some((l) => l.slug === cleanSlug);
          return {
            landings: exists
              ? state.landings.map((l) => (l.slug === cleanSlug ? normalized : l))
              : [normalized, ...state.landings],
          };
        });
        void pushLandingToSupabase(normalized).then((err) => {
          if (err) set({ syncError: err });
        });
      },

      toggleLandingActive: (slug) => {
        set((state) => ({
          landings: state.landings.map((l) =>
            l.slug === slug ? { ...l, isActive: !l.isActive } : l,
          ),
        }));
        const target = get().landings.find((l) => l.slug === slug);
        if (target) {
          void pushLandingToSupabase(target).then((err) => {
            if (err) set({ syncError: err });
          });
        }
      },

      resetToOfficialDefaults: () =>
        set({
          products: buildInitialProducts(),
          rulesByMenu: buildInitialRules(),
          landings: buildInitialLandings(),
        }),
    }),
    {
      name: 'lasopota_dynamic_catalog_v1',
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const defaults = buildInitialProducts();
        const existingSkus = new Set(state.products.map((p) => p.sku));
        const cleaned: EditableProductRecord[] = state.products.map((p) => ({
          ...p,
          name: fixMojibake(p.name),
          description: p.description ? fixMojibake(p.description) : p.description,
        }));
        for (const def of defaults) {
          if (!existingSkus.has(def.sku)) {
            cleaned.push(def);
          }
        }
        state.products = cleaned;
      },
    },
  ),
);
