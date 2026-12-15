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
      quotes: [],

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
    { name: 'lasopota_quotes_v2' },
  ),
);
