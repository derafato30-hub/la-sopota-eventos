import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from './supabase';
import { fixMojibake, fixMojibakeDeep } from './encoding';

export type CmsSectionType =
  | 'hero'
  | 'services_grid'
  | 'campaign_banner'
  | 'success_cases'
  | 'testimonials'
  | 'how_it_works'
  | 'media_text';

export interface CmsSiteSettings {
  brandName: string;
  cateringBrandName: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  cityLocation: string;
  footerSlogan: string;
  accentColor: string;
  bankAccountsText: string;
  instagramUrl: string;
  facebookUrl: string;
}

export interface CmsSectionRecord {
  id: string;
  sectionKey: string;
  sectionType: CmsSectionType;
  label: string;
  sortOrder: number;
  isVisible: boolean;
  draftConfig: Record<string, unknown>;
  publishedConfig: Record<string, unknown>;
  previousPublishedConfig?: Record<string, unknown> | null;
}

const DEFAULT_SETTINGS: CmsSiteSettings = {
  brandName: 'La Sopota Eventos',
  cateringBrandName: 'La Sopota Banquetes y Reuniones',
  whatsappNumber: '50498087101',
  whatsappDisplay: '+504 9808-7101',
  cityLocation: 'Comayagua, Honduras',
  footerSlogan: 'LA MADRE DE TODAS LAS CENAS Y EVENTOS',
  accentColor: '#D4AF37',
  bankAccountsText: 'BAC / Ficohsa / Atlántida (se envían al confirmar cupo)',
  instagramUrl: '',
  facebookUrl: '',
};

const INITIAL_SECTIONS: CmsSectionRecord[] = [
  {
    id: 'sec-hero',
    sectionKey: 'hero_main',
    sectionType: 'hero',
    label: 'Portada Principal (Hero)',
    sortOrder: 1,
    isVisible: true,
    draftConfig: {
      badge: 'La Sopota Eventos · Todo el Año · Comayagua',
      headline: 'Esta Navidad, tu único trabajo será',
      highlightedText: 'servir la mesa.',
      subtitle:
        'Cenas navideñas, banquetes familiares, catering corporativo en vajilla de loza blanca y celebraciones casuales con el sazón inconfundible de La Sopota.',
      bgImageUrl: '/media/campana-navidad-2026.jpg',
      overlayOpacity: 0.65,
      heightMode: 'standard',
      textSize: 'xl',
      primaryCtaLabel: 'Armar Mi Pedido',
      primaryCtaPath: '/c/navidad-2026',
      secondaryCtaLabel: 'Cotizar Evento por WhatsApp',
      secondaryWaText: '¡Hola La Sopota Eventos! Me gustaría cotizar un evento personalizado.',
    },
    publishedConfig: {
      badge: 'La Sopota Eventos · Todo el Año · Comayagua',
      headline: 'Esta Navidad, tu único trabajo será',
      highlightedText: 'servir la mesa.',
      subtitle:
        'Cenas navideñas, banquetes familiares, catering corporativo en vajilla de loza blanca y celebraciones casuales con el sazón inconfundible de La Sopota.',
      bgImageUrl: '/media/campana-navidad-2026.jpg',
      overlayOpacity: 0.65,
      heightMode: 'standard',
      textSize: 'xl',
      primaryCtaLabel: 'Armar Mi Pedido',
      primaryCtaPath: '/c/navidad-2026',
      secondaryCtaLabel: 'Cotizar Evento por WhatsApp',
      secondaryWaText: '¡Hola La Sopota Eventos! Me gustaría cotizar un evento personalizado.',
    },
  },
  {
    id: 'sec-services',
    sectionKey: 'services_year_round',
    sectionType: 'services_grid',
    label: 'Servicios Todo el Año',
    sortOrder: 2,
    isVisible: true,
    draftConfig: {
      title: 'Experiencias Gastronómicas Todo el Año',
      subtitle: 'Desde cenas personales hasta banquetes corporativos y celebraciones casuales.',
      columns: 4,
      imageAspect: '4:3',
      cards: [
        {
          id: 'srv-1',
          title: 'Reuniones Navideñas',
          description: 'Cenas personales, combos familiares de 5 a 20 personas y Arma Tu Cena.',
          badgePrice: 'Desde L. 220',
          imageUrl: '/media/campana-navidad-2026.jpg',
          actionPath: '/c/navidad-2026',
        },
        {
          id: 'srv-2',
          title: 'Eventos Corporativos',
          description: 'Menús en loza blanca, protocolo cero impacto, mesero ejecutivo y cristalería.',
          badgePrice: 'Desde L. 250 / p.p.',
          imageUrl: '/media/campana-navidad-2026.jpg',
          actionPath: '/menus?tab=corporativos',
        },
        {
          id: 'srv-3',
          title: 'Taqueadas y Pupusas',
          description: 'Tacos doble tortilla, gringas, barra completa y pupusas mixtas recién hechas.',
          badgePrice: 'Desde L. 75',
          imageUrl: '/media/boquitas-navidenas.jpg',
          actionPath: '/menus?tab=eventos-casuales',
        },
        {
          id: 'srv-4',
          title: 'Boquitas Navideñas',
          description: '7 especialidades saladas y 3 dulces para abrir cualquier celebración.',
          badgePrice: 'L. 20 c/u · Mín. 25',
          imageUrl: '/media/boquitas-navidenas.jpg',
          actionPath: '/menus?tab=boquitas-navidenas',
        },
      ],
    },
    publishedConfig: {
      title: 'Experiencias Gastronómicas Todo el Año',
      subtitle: 'Desde cenas personales hasta banquetes corporativos y celebraciones casuales.',
      columns: 4,
      imageAspect: '4:3',
      cards: [
        {
          id: 'srv-1',
          title: 'Reuniones Navideñas',
          description: 'Cenas personales, combos familiares de 5 a 20 personas y Arma Tu Cena.',
          badgePrice: 'Desde L. 220',
          imageUrl: '/media/campana-navidad-2026.jpg',
          actionPath: '/c/navidad-2026',
        },
        {
          id: 'srv-2',
          title: 'Eventos Corporativos',
          description: 'Menús en loza blanca, protocolo cero impacto, mesero ejecutivo y cristalería.',
          badgePrice: 'Desde L. 250 / p.p.',
          imageUrl: '/media/campana-navidad-2026.jpg',
          actionPath: '/menus?tab=corporativos',
        },
        {
          id: 'srv-3',
          title: 'Taqueadas y Pupusas',
          description: 'Tacos doble tortilla, gringas, barra completa y pupusas mixtas recién hechas.',
          badgePrice: 'Desde L. 75',
          imageUrl: '/media/boquitas-navidenas.jpg',
          actionPath: '/menus?tab=eventos-casuales',
        },
        {
          id: 'srv-4',
          title: 'Boquitas Navideñas',
          description: '7 especialidades saladas y 3 dulces para abrir cualquier celebración.',
          badgePrice: 'L. 20 c/u · Mín. 25',
          imageUrl: '/media/boquitas-navidenas.jpg',
          actionPath: '/menus?tab=boquitas-navidenas',
        },
      ],
    },
  },
  {
    id: 'sec-campaign',
    sectionKey: 'campaign_boquitas',
    sectionType: 'campaign_banner',
    label: 'Banner de Campaña Destacada',
    sortOrder: 3,
    isVisible: true,
    draftConfig: {
      badge: 'Complemento Estrella · L. 20 c/u',
      title: 'Boquitas Navideñas para tus Celebraciones de Fin de Año',
      description:
        'Deditos de queso, mini pizzas, catrachitas, rollitos de jamón y pollo, shots de flan y arroz con leche. Combínalas libremente a partir de 25 unidades.',
      imageUrl: '/media/boquitas-navidenas.jpg',
      layout: 'image-right',
      ctaLabel: 'Armar Bandeja de Boquitas',
      targetPath: '/menus?tab=boquitas-navidenas',
    },
    publishedConfig: {
      badge: 'Complemento Estrella · L. 20 c/u',
      title: 'Boquitas Navideñas para tus Celebraciones de Fin de Año',
      description:
        'Deditos de queso, mini pizzas, catrachitas, rollitos de jamón y pollo, shots de flan y arroz con leche. Combínalas libremente a partir de 25 unidades.',
      imageUrl: '/media/boquitas-navidenas.jpg',
      layout: 'image-right',
      ctaLabel: 'Armar Bandeja de Boquitas',
      targetPath: '/menus?tab=boquitas-navidenas',
    },
  },
  {
    id: 'sec-cases',
    sectionKey: 'success_cases_gallery',
    sectionType: 'success_cases',
    label: 'Casos de Éxito (Galería de Eventos)',
    sortOrder: 4,
    isVisible: true,
    draftConfig: {
      title: 'Casos de Éxito',
      subtitle: 'Celebraciones reales servidas con puntualidad, presentación impecable y el sabor que nos distingue.',
      columns: 3,
      imageAspect: '4:3',
      items: [
        {
          id: 'case-1',
          title: 'Banquete Navideño Familiar',
          eventType: 'Reunión Navideña',
          guestCount: 20,
          imageUrl: '/media/campana-navidad-2026.jpg',
          quoteText: 'Todo llegó listo para servir, abundante y delicioso. Cero estrés en cocina.',
        },
        {
          id: 'case-2',
          title: 'Cóctel de Fin de Año Empresarial',
          eventType: 'Evento Corporativo',
          guestCount: 45,
          imageUrl: '/media/boquitas-navidenas.jpg',
          quoteText: 'Excelente presentación de boquitas y servicio puntual para todo el equipo.',
        },
        {
          id: 'case-3',
          title: 'Cena Ejecutiva en Loza Blanca',
          eventType: 'Catering Formal',
          guestCount: 30,
          imageUrl: '/media/campana-navidad-2026.jpg',
          quoteText: 'Montaje impecable bajo protocolo cero impacto y atención de primera.',
        },
      ],
    },
    publishedConfig: {
      title: 'Casos de Éxito',
      subtitle: 'Celebraciones reales servidas con puntualidad, presentación impecable y el sabor que nos distingue.',
      columns: 3,
      imageAspect: '4:3',
      items: [
        {
          id: 'case-1',
          title: 'Banquete Navideño Familiar',
          eventType: 'Reunión Navideña',
          guestCount: 20,
          imageUrl: '/media/campana-navidad-2026.jpg',
          quoteText: 'Todo llegó listo para servir, abundante y delicioso. Cero estrés en cocina.',
        },
        {
          id: 'case-2',
          title: 'Cóctel de Fin de Año Empresarial',
          eventType: 'Evento Corporativo',
          guestCount: 45,
          imageUrl: '/media/boquitas-navidenas.jpg',
          quoteText: 'Excelente presentación de boquitas y servicio puntual para todo el equipo.',
        },
        {
          id: 'case-3',
          title: 'Cena Ejecutiva en Loza Blanca',
          eventType: 'Catering Formal',
          guestCount: 30,
          imageUrl: '/media/campana-navidad-2026.jpg',
          quoteText: 'Montaje impecable bajo protocolo cero impacto y atención de primera.',
        },
      ],
    },
  },
  {
    id: 'sec-testimonials',
    sectionKey: 'testimonials_main',
    sectionType: 'testimonials',
    label: 'Testimonios de Clientes',
    sortOrder: 5,
    isVisible: true,
    draftConfig: {
      title: 'Lo que dicen nuestros clientes',
      items: [
        {
          id: 'tst-1',
          authorName: 'Familia López',
          eventLabel: 'Combo Fiesta de Fin de Año (20 pax)',
          quote: 'La pierna horneada y el arroz navideño fueron el centro de la noche. Súper recomendado.',
          rating: 5,
        },
        {
          id: 'tst-2',
          authorName: 'Lic. Roberto Cáceres',
          eventLabel: 'Cena Corporativa · 30 invitados',
          quote: 'La cotización formal y el montaje en loza blanca superaron nuestras expectativas.',
          rating: 5,
        },
        {
          id: 'tst-3',
          authorName: 'Andrea Mejía',
          eventLabel: 'Taqueada Familiar · 35 platos',
          quote: 'Las salsas, el guacamole y las gringas recién hechas encantaron a todos los invitados.',
          rating: 5,
        },
      ],
    },
    publishedConfig: {
      title: 'Lo que dicen nuestros clientes',
      items: [
        {
          id: 'tst-1',
          authorName: 'Familia López',
          eventLabel: 'Combo Fiesta de Fin de Año (20 pax)',
          quote: 'La pierna horneada y el arroz navideño fueron el centro de la noche. Súper recomendado.',
          rating: 5,
        },
        {
          id: 'tst-2',
          authorName: 'Lic. Roberto Cáceres',
          eventLabel: 'Cena Corporativa · 30 invitados',
          quote: 'La cotización formal y el montaje en loza blanca superaron nuestras expectativas.',
          rating: 5,
        },
        {
          id: 'tst-3',
          authorName: 'Andrea Mejía',
          eventLabel: 'Taqueada Familiar · 35 platos',
          quote: 'Las salsas, el guacamole y las gringas recién hechas encantaron a todos los invitados.',
          rating: 5,
        },
      ],
    },
  },
  {
    id: 'sec-how',
    sectionKey: 'how_it_works_main',
    sectionType: 'how_it_works',
    label: 'Cómo Funciona (3 Pasos)',
    sortOrder: 6,
    isVisible: true,
    draftConfig: {
      title: 'Reservar tu Evento es Así de Simple',
      steps: [
        {
          num: '01',
          title: 'Arma tu Menú en Línea',
          text: 'Elige tu combo navideño, menú corporativo o taqueada y mira el precio transparente al instante.',
        },
        {
          num: '02',
          title: 'Confirma Cupo por WhatsApp',
          text: 'Tu pedido genera un código único y te conecta directo con nuestro equipo (+504 9808-7101).',
        },
        {
          num: '03',
          title: 'Disfruta sin Estrés',
          text: 'Recoge tus bandejas listas para servir o recibe nuestro montaje en sitio según tu evento.',
        },
      ],
    },
    publishedConfig: {
      title: 'Reservar tu Evento es Así de Simple',
      steps: [
        {
          num: '01',
          title: 'Arma tu Menú en Línea',
          text: 'Elige tu combo navideño, menú corporativo o taqueada y mira el precio transparente al instante.',
        },
        {
          num: '02',
          title: 'Confirma Cupo por WhatsApp',
          text: 'Tu pedido genera un código único y te conecta directo con nuestro equipo (+504 9808-7101).',
        },
        {
          num: '03',
          title: 'Disfruta sin Estrés',
          text: 'Recoge tus bandejas listas para servir o recibe nuestro montaje en sitio según tu evento.',
        },
      ],
    },
  },
];

function normalizeSectionConfig(
  sectionType: CmsSectionType,
  raw: Record<string, unknown> | null | undefined,
  fallback: Record<string, unknown> = {},
): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const merged: Record<string, unknown> = { ...fallback, ...raw };

  if (sectionType === 'hero') {
    const primaryCta = raw.primaryCta as { label?: string; targetValue?: string } | undefined;
    const secondaryCta = raw.secondaryCta as { label?: string; targetValue?: string } | undefined;
    if (!merged.primaryCtaLabel && primaryCta?.label) merged.primaryCtaLabel = primaryCta.label;
    if (!merged.primaryCtaPath && primaryCta?.targetValue) merged.primaryCtaPath = primaryCta.targetValue;
    if (!merged.secondaryCtaLabel && secondaryCta?.label) merged.secondaryCtaLabel = secondaryCta.label;
    if (!merged.secondaryWaText && secondaryCta?.targetValue) merged.secondaryWaText = secondaryCta.targetValue;
  }

  if (sectionType === 'services_grid' && Array.isArray(raw.cards)) {
    merged.cards = (raw.cards as Record<string, unknown>[]).map((card, idx) => ({
      ...card,
      id: (card.id as string) ?? `srv-${idx + 1}`,
      actionPath: (card.actionPath as string) ?? (card.actionValue as string) ?? '/menus',
    }));
  }

  return merged;
}

async function pushSettingsToSupabase(settings: CmsSiteSettings): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return null;
    const { error } = await supabase
      .from('site_settings')
      .upsert(
        {
          id: 1,
          brand_name: settings.brandName,
          catering_brand_name: settings.cateringBrandName,
          whatsapp_number: settings.whatsappNumber,
          whatsapp_display: settings.whatsappDisplay,
          city_location: settings.cityLocation,
          footer_slogan: settings.footerSlogan,
          accent_color: settings.accentColor,
          social_links: {
            instagram: settings.instagramUrl,
            facebook: settings.facebookUrl,
          },
          bank_accounts: settings.bankAccountsText ? [{ summary: settings.bankAccountsText }] : [],
        },
        { onConflict: 'id' },
      );
    if (error) {
      console.warn('[CMS] Error al guardar site_settings en Supabase:', error.message);
      return error.message;
    }
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : 'Error de red';
  }
}

async function pushSectionsToSupabase(
  sections: CmsSectionRecord[],
  publishNow: boolean,
): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return null;

    const nowIso = new Date().toISOString();
    const payload = sections.map((sec) => ({
      section_key: sec.sectionKey,
      section_type: sec.sectionType,
      label: sec.label,
      sort_order: sec.sortOrder,
      is_visible: sec.isVisible,
      draft_config: sec.draftConfig,
      ...(publishNow
        ? {
            published_config: sec.publishedConfig,
            previous_published_config: sec.previousPublishedConfig ?? null,
            published_at: nowIso,
          }
        : {}),
    }));

    const { error } = await supabase
      .from('cms_sections')
      .upsert(payload, { onConflict: 'section_key' });

    if (error) {
      console.warn('[CMS] Error al guardar cms_sections en Supabase:', error.message);
      return error.message;
    }
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : 'Error de red';
  }
}

interface CmsStoreState {
  settings: CmsSiteSettings;
  sections: CmsSectionRecord[];
  hasUnpublishedChanges: boolean;
  syncError: string | null;
  syncFromSupabase: (includeDrafts?: boolean) => Promise<void>;
  updateSettings: (patch: Partial<CmsSiteSettings>) => void;
  updateSectionDraft: (id: string, patch: Record<string, unknown>) => void;
  toggleSectionVisibility: (id: string) => void;
  moveSection: (id: string, direction: 'up' | 'down') => void;
  addMediaTextSection: () => CmsSectionRecord;
  removeSection: (id: string) => void;
  publishAllDrafts: () => void;
  discardDrafts: () => void;
  revertToPreviousPublished: () => boolean;
}

export const useCmsStore = create<CmsStoreState>()(
  persist(
    (set, get) => ({
      settings: DEFAULT_SETTINGS,
      sections: INITIAL_SECTIONS,
      hasUnpublishedChanges: false,
      syncError: null,

      syncFromSupabase: async (includeDrafts = false) => {
        if (!supabase) return;
        try {
          const settingsTable = includeDrafts ? 'site_settings' : 'public_site_settings';
          const { data: sRow, error: sErr } = await supabase
            .from(settingsTable)
            .select('*')
            .limit(1)
            .maybeSingle();

          if (!sErr && sRow) {
            const social = (sRow.social_links ?? {}) as Record<string, string>;
            const banks = Array.isArray(sRow.bank_accounts) ? sRow.bank_accounts : [];
            const bankSummary =
              (banks[0] as { summary?: string } | undefined)?.summary ??
              get().settings.bankAccountsText;

            set((state) => ({
              settings: {
                ...state.settings,
                brandName: fixMojibake(sRow.brand_name ?? state.settings.brandName),
                cateringBrandName: fixMojibake(sRow.catering_brand_name ?? state.settings.cateringBrandName),
                whatsappNumber: sRow.whatsapp_number ?? state.settings.whatsappNumber,
                whatsappDisplay: sRow.whatsapp_display ?? state.settings.whatsappDisplay,
                cityLocation: fixMojibake(sRow.city_location ?? state.settings.cityLocation),
                footerSlogan: fixMojibake(sRow.footer_slogan ?? state.settings.footerSlogan),
                accentColor: sRow.accent_color ?? state.settings.accentColor,
                instagramUrl: social.instagram ?? state.settings.instagramUrl,
                facebookUrl: social.facebook ?? state.settings.facebookUrl,
                bankAccountsText: fixMojibake(bankSummary),
              },
            }));
          }

          let secRows: Record<string, unknown>[] | null = null;
          if (includeDrafts) {
            const { data, error } = await supabase
              .from('cms_sections')
              .select('*')
              .order('sort_order', { ascending: true });
            if (!error && data) secRows = data as Record<string, unknown>[];
          }
          if (!secRows) {
            const { data, error } = await supabase
              .from('public_cms_sections')
              .select('*')
              .order('sort_order', { ascending: true });
            if (!error && data) secRows = data as Record<string, unknown>[];
          }

          if (secRows && secRows.length > 0) {
            const initialByKey = new Map(INITIAL_SECTIONS.map((s) => [s.sectionKey, s]));
            const mapped: CmsSectionRecord[] = secRows
              .filter((row) => String(row.section_key) !== 'ops_kds_progress_v1')
              .map((row) => {
              const key = String(row.section_key);
              const type = row.section_type as CmsSectionType;
              const fallback = initialByKey.get(key);
              const pubRaw = row.published_config as Record<string, unknown> | undefined;
              const draftRaw = (row.draft_config as Record<string, unknown> | undefined) ?? pubRaw;

              const publishedConfig = fixMojibakeDeep(
                normalizeSectionConfig(
                  type,
                  pubRaw,
                  fallback?.publishedConfig ?? {},
                ),
              );
              const draftConfig = fixMojibakeDeep(
                normalizeSectionConfig(
                  type,
                  draftRaw,
                  publishedConfig,
                ),
              );

              return {
                id: fallback?.id ?? String(row.id),
                sectionKey: key,
                sectionType: type,
                label: fixMojibake(String(row.label ?? fallback?.label ?? key)),
                sortOrder: Number(row.sort_order ?? fallback?.sortOrder ?? 99),
                isVisible: row.is_visible !== undefined ? Boolean(row.is_visible) : true,
                draftConfig,
                publishedConfig,
                previousPublishedConfig:
                  (row.previous_published_config as Record<string, unknown> | null) ?? null,
              };
            });

            // Conserva secciones locales nuevas que aún no existan en Supabase
            for (const initSec of INITIAL_SECTIONS) {
              if (!mapped.some((m) => m.sectionKey === initSec.sectionKey)) {
                mapped.push(initSec);
              }
            }
            mapped.sort((a, b) => a.sortOrder - b.sortOrder);
            set({ sections: mapped, syncError: null });
          }
        } catch (err) {
          console.warn('[CMS] No se pudo sincronizar desde Supabase:', err);
        }
      },

      updateSettings: (patch) => {
        set((s) => ({ settings: { ...s.settings, ...patch } }));
        void pushSettingsToSupabase(get().settings).then((err) => {
          if (err) set({ syncError: err });
        });
      },

      updateSectionDraft: (id, patch) =>
        set((s) => ({
          hasUnpublishedChanges: true,
          sections: s.sections.map((sec) =>
            sec.id === id ? { ...sec, draftConfig: { ...sec.draftConfig, ...patch } } : sec,
          ),
        })),

      toggleSectionVisibility: (id) =>
        set((s) => ({
          hasUnpublishedChanges: true,
          sections: s.sections.map((sec) =>
            sec.id === id ? { ...sec, isVisible: !sec.isVisible } : sec,
          ),
        })),

      moveSection: (id, direction) =>
        set((s) => {
          const sorted = [...s.sections].sort((a, b) => a.sortOrder - b.sortOrder);
          const idx = sorted.findIndex((sec) => sec.id === id);
          if (idx < 0) return s;
          const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= sorted.length) return s;

          const tmp = sorted[idx];
          sorted[idx] = sorted[targetIdx];
          sorted[targetIdx] = tmp;

          return {
            hasUnpublishedChanges: true,
            sections: sorted.map((sec, i) => ({ ...sec, sortOrder: i + 1 })),
          };
        }),

      addMediaTextSection: () => {
        const nextOrder = get().sections.length + 1;
        const created: CmsSectionRecord = {
          id: `sec-media-${Date.now()}`,
          sectionKey: `media_text_${Date.now()}`,
          sectionType: 'media_text',
          label: `Bloque Promocional #${nextOrder}`,
          sortOrder: nextOrder,
          isVisible: true,
          draftConfig: {
            title: 'Nueva Campaña o Promoción Especial',
            body: 'Describe aquí tu nueva oferta de temporada, paquete especial o historia de La Sopota.',
            imageUrl: '/media/campana-navidad-2026.jpg',
            imagePosition: 'left',
            imageSize: 'md',
            ctaLabel: 'Cotizar por WhatsApp',
          },
          publishedConfig: {
            title: 'Nueva Campaña o Promoción Especial',
            body: 'Describe aquí tu nueva oferta de temporada, paquete especial o historia de La Sopota.',
            imageUrl: '/media/campana-navidad-2026.jpg',
            imagePosition: 'left',
            imageSize: 'md',
            ctaLabel: 'Cotizar por WhatsApp',
          },
        };
        set((s) => ({
          hasUnpublishedChanges: true,
          sections: [...s.sections, created],
        }));
        return created;
      },

      removeSection: (id) =>
        set((s) => ({
          hasUnpublishedChanges: true,
          sections: s.sections.filter((sec) => sec.id !== id),
        })),

      publishAllDrafts: () => {
        set((s) => ({
          hasUnpublishedChanges: false,
          syncError: null,
          sections: s.sections.map((sec) => ({
            ...sec,
            previousPublishedConfig: sec.publishedConfig,
            publishedConfig: { ...sec.draftConfig },
          })),
        }));
        const current = get();
        void Promise.all([
          pushSettingsToSupabase(current.settings),
          pushSectionsToSupabase(current.sections, true),
        ]).then(([err1, err2]) => {
          const err = err1 || err2;
          if (err) set({ syncError: err });
        });
      },

      discardDrafts: () =>
        set((s) => ({
          hasUnpublishedChanges: false,
          sections: s.sections.map((sec) => ({
            ...sec,
            draftConfig: { ...sec.publishedConfig },
          })),
        })),

      revertToPreviousPublished: () => {
        const hasPrev = get().sections.some((s) => Boolean(s.previousPublishedConfig));
        if (!hasPrev) return false;
        set((s) => ({
          hasUnpublishedChanges: false,
          sections: s.sections.map((sec) =>
            sec.previousPublishedConfig
              ? {
                  ...sec,
                  publishedConfig: { ...sec.previousPublishedConfig },
                  draftConfig: { ...sec.previousPublishedConfig },
                }
              : sec,
          ),
        }));
        void pushSectionsToSupabase(get().sections, true).then((err) => {
          if (err) set({ syncError: err });
        });
        return true;
      },
    }),
    { name: 'lasopota_cms_v1' },
  ),
);
