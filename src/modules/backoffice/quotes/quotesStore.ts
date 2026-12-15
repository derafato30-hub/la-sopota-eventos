import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { calculateQuoteTotals } from '@/lib/pricing';
import type { EventType, QuoteLineItem } from '@/types/domain';
import type { QuotePdfTheme } from './QuotePdfGenerator';

export type QuoteStatus = 'draft' | 'sent' | 'approved' | 'converted' | 'cancelled';

export interface OpsQuote {
  id: string;
  quoteCode: string;
  customerName: string;
  customerPhone: string;
  companyName?: string;
  eventType: EventType;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  guestCount?: number;
  hasCateringMobilization: boolean;
  locationNotes?: string;
  applyIsv: boolean;
  isvRate: number;
  pdfThemeDefault: QuotePdfTheme;
  status: QuoteStatus;
  validUntil?: string;
  termsNotes: string;
  items: QuoteLineItem[];
  subtotal: number;
  isvAmount: number;
  totalAmount: number;
  convertedOrderCode?: string;
  isTestQuote: boolean;
  createdAt: string;
}

const INITIAL_SAMPLE_QUOTES: OpsQuote[] = [
  {
    id: 'quote-seed-1',
    quoteCode: 'COT-2026-0001',
    customerName: 'Lic. Roberto Cáceres',
    customerPhone: '9750-3300',
    companyName: 'Grupo Industrial Comayagua',
    eventType: 'corporate',
    eventTitle: 'Cena Ejecutiva de Fin de Año (30 Invitados)',
    eventDate: '2026-12-20',
    eventTime: '19:00',
    guestCount: 30,
    hasCateringMobilization: true,
    locationNotes: 'Salón Corporativo Zona Industrial — protocolo cero impacto',
    applyIsv: true,
    isvRate: 0.15,
    pdfThemeDefault: 'light',
    status: 'sent',
    validUntil: '2026-12-15',
    termsNotes:
      'Para reservar formalmente la fecha en nuestro calendario de operaciones y garantizar materia prima premium se requiere anticipo al confirmar el servicio. Incluye montaje en vajilla de loza blanca.',
    isTestQuote: true,
    createdAt: '2026-12-08T16:00:00Z',
    items: [
      {
        id: 'qi-1',
        sectionGroup: 'I. Menú Principal (Plato Fuerte)',
        customName: 'Medallones de Cerdo con Glaseado de Durazno y Romero',
        description: 'Incluye Puré de Papa Sedoso + Ensalada Waldorf Ejecutiva y montaje en vajilla de loza blanca.',
        pricingUnit: 'persona',
        quantity: 30,
        catalogUnitPrice: 280,
        unitPriceOverride: 270, // Precio especial negociado por volumen
        isCustomItem: false,
      },
      {
        id: 'qi-2',
        sectionGroup: 'II. Complementos Opcionales',
        customName: 'Shots de Cheesecake de Maracuyá',
        description: 'Postre sedoso con coulis vibrante servido en vaso cristalino.',
        pricingUnit: 'persona',
        quantity: 30,
        catalogUnitPrice: 90,
        unitPriceOverride: 90,
        isCustomItem: false,
      },
      {
        id: 'qi-3',
        sectionGroup: 'III. Logística, Alquileres y Servicio',
        customName: 'Atención de Sala (Mesero Ejecutivo)',
        description: 'Montaje previo, servicio sincronizado y desmontaje total bajo protocolo cero impacto.',
        pricingUnit: 'evento',
        quantity: 1,
        catalogUnitPrice: 1000,
        unitPriceOverride: 1000,
        isCustomItem: false,
      },
      {
        id: 'qi-4',
        sectionGroup: 'III. Logística, Alquileres y Servicio',
        customName: 'Alquiler de Cristalería, Copas y Transporte',
        description: '30 copas de cristal, hieleras, refrescos naturales y movilización ida y vuelta.',
        pricingUnit: 'evento',
        quantity: 1,
        catalogUnitPrice: null,
        unitPriceOverride: 1800,
        isCustomItem: true,
      },
    ],
    subtotal: 13600,
    isvAmount: 2040,
    totalAmount: 15640,
  },
];

interface QuotesStoreState {
  quotes: OpsQuote[];
  saveQuote: (draft: Omit<OpsQuote, 'id' | 'quoteCode' | 'subtotal' | 'isvAmount' | 'totalAmount' | 'createdAt'> & { id?: string; quoteCode?: string }) => OpsQuote;
  duplicateQuote: (quoteId: string) => OpsQuote | null;
  markQuoteConverted: (quoteId: string, orderCode: string) => void;
  deleteQuote: (quoteId: string) => void;
}

export const useQuotesStore = create<QuotesStoreState>()(
  persist(
    (set, get) => ({
      quotes: INITIAL_SAMPLE_QUOTES,

      saveQuote: (draft) => {
        const totals = calculateQuoteTotals(draft.items, draft.applyIsv, draft.isvRate);
        const existing = draft.id ? get().quotes.find((q) => q.id === draft.id) : undefined;

        if (existing) {
          const updated: OpsQuote = {
            ...existing,
            ...draft,
            id: existing.id,
            quoteCode: existing.quoteCode,
            subtotal: totals.subtotal,
            isvAmount: totals.isvAmount,
            totalAmount: totals.totalAmount,
          };
          set((s) => ({ quotes: s.quotes.map((q) => (q.id === existing.id ? updated : q)) }));
          return updated;
        }

        const seq = String(get().quotes.length + 1).padStart(4, '0');
        const created: OpsQuote = {
          ...draft,
          id: `quote-${Date.now()}`,
          quoteCode: `COT-${new Date().getFullYear()}-${seq}`,
          subtotal: totals.subtotal,
          isvAmount: totals.isvAmount,
          totalAmount: totals.totalAmount,
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ quotes: [created, ...s.quotes] }));
        return created;
      },

      duplicateQuote: (quoteId) => {
        const orig = get().quotes.find((q) => q.id === quoteId);
        if (!orig) return null;
        const seq = String(get().quotes.length + 1).padStart(4, '0');
        const copy: OpsQuote = {
          ...orig,
          id: `quote-${Date.now()}`,
          quoteCode: `COT-${new Date().getFullYear()}-${seq}`,
          eventTitle: `${orig.eventTitle} (Variante)`,
          status: 'draft',
          convertedOrderCode: undefined,
          items: orig.items.map((it, idx) => ({ ...it, id: `qi-${Date.now()}-${idx}` })),
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ quotes: [copy, ...s.quotes] }));
        return copy;
      },

      markQuoteConverted: (quoteId, orderCode) =>
        set((s) => ({
          quotes: s.quotes.map((q) =>
            q.id === quoteId ? { ...q, status: 'converted', convertedOrderCode: orderCode } : q,
          ),
        })),

      deleteQuote: (quoteId) =>
        set((s) => ({ quotes: s.quotes.filter((q) => q.id !== quoteId) })),
    }),
    { name: 'lasopota_quotes_v1' },
  ),
);
