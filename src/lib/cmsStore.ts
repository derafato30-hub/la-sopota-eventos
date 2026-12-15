import { create } from 'zustand';
import { persist } from 'zustand/middleware';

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

interface CmsStoreState {
  settings: CmsSiteSettings;
  sections: CmsSectionRecord[];
  hasUnpublishedChanges: boolean;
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

      updateSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, ...patch } })),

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

      publishAllDrafts: () =>
        set((s) => ({
          hasUnpublishedChanges: false,
          sections: s.sections.map((sec) => ({
            ...sec,
            previousPublishedConfig: sec.publishedConfig,
            publishedConfig: { ...sec.draftConfig },
          })),
        })),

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
        return true;
      },
    }),
    { name: 'lasopota_cms_v1' },
  ),
);
