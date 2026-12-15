import { useMemo, useState } from 'react';
import {
  FileText,
  Plus,
  Copy,
  Trash2,
  ArrowRightCircle,
  Moon,
  Sun,
  CheckCircle2,
  PackagePlus,
  Save,
  User,
  Phone,
  Building,
  Calendar,
  Clock,
  MapPin,
} from 'lucide-react';
import { GlassInput } from '@/lib/components/GlassInput';
import { calculateQuoteTotals, formatLempiras } from '@/lib/pricing';
import { useDynamicCatalogStore } from '@/lib/dynamicCatalogStore';
import type { EventType, QuoteLineItem } from '@/types/domain';
import { useAuth } from '../auth/AuthContext';
import { Can } from '../auth/Can';
import { useOpsStore } from '../store/opsStore';
import { exportQuoteToPdf } from './QuotePdfGenerator';
import { useQuotesStore, type OpsQuote } from './quotesStore';

const SECTION_GROUPS = [
  'I. Menú Principal (Plato Fuerte)',
  'II. Complementos Opcionales',
  'III. Logística, Alquileres y Servicio',
  'IV. Bebidas y Extras',
];

function createEmptyQuoteDraft(isSandbox: boolean): Omit<OpsQuote, 'id' | 'quoteCode' | 'subtotal' | 'isvAmount' | 'totalAmount' | 'createdAt'> {
  return {
    customerName: '',
    customerPhone: '',
    companyName: '',
    eventType: 'corporate',
    eventTitle: '',
    eventDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    eventTime: '19:00',
    guestCount: 25,
    hasCateringMobilization: true,
    locationNotes: '',
    applyIsv: false,
    isvRate: 0.15,
    pdfThemeDefault: 'light',
    status: 'draft',
    validUntil: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
    termsNotes:
      'Para reservar formalmente la fecha en nuestro calendario de operaciones y garantizar materia prima se requiere un anticipo al confirmar el servicio.',
    items: [],
    isTestQuote: isSandbox,
  };
}

export function QuotesView() {
  const { user, hasPermission } = useAuth();
  const { quotes, saveQuote, duplicateQuote, markQuoteConverted, deleteQuote } = useQuotesStore();
  const createOrderFromQuote = useOpsStore((s) => s.createOrderFromQuote);
  const catalogProducts = useDynamicCatalogStore((s) => s.products);

  const [editingId, setEditingId] = useState<string | null>(quotes[0]?.id ?? null);
  const [draft, setDraft] = useState(() => {
    if (quotes[0]) {
      const { id: _id, quoteCode: _qc, subtotal: _s, isvAmount: _i, totalAmount: _t, createdAt: _c, ...rest } = quotes[0];
      return rest;
    }
    return createEmptyQuoteDraft(Boolean(user?.isSandboxAccount));
  });

  const [showCatalogPicker, setShowCatalogPicker] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const canOverridePrice = hasPermission('quotes:override_price');
  const activeSavedQuote = quotes.find((q) => q.id === editingId) ?? null;

  const totals = useMemo(
    () => calculateQuoteTotals(draft.items, draft.applyIsv, draft.isvRate),
    [draft.items, draft.applyIsv, draft.isvRate],
  );

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 4000);
  };

  const loadQuoteIntoEditor = (q: OpsQuote) => {
    setEditingId(q.id);
    const { id: _id, quoteCode: _qc, subtotal: _s, isvAmount: _i, totalAmount: _t, createdAt: _c, ...rest } = q;
    setDraft(rest);
  };

  const handleNewQuote = () => {
    setEditingId(null);
    setDraft(createEmptyQuoteDraft(Boolean(user?.isSandboxAccount)));
  };

  const handleSave = (): OpsQuote => {
    const saved = saveQuote({
      ...draft,
      id: editingId ?? undefined,
      customerName: draft.customerName.trim() || 'Cliente Sin Nombre',
      eventTitle: draft.eventTitle.trim() || 'Evento Personalizado',
    });
    setEditingId(saved.id);
    showToast(`Cotización #${saved.quoteCode} guardada correctamente.`);
    return saved;
  };

  const handleExportPdf = (theme: 'dark' | 'light') => {
    const saved = handleSave();
    exportQuoteToPdf(saved, theme);
  };

  const handleConvertToOrder = () => {
    const saved = handleSave();
    if (saved.status === 'converted') {
      showToast(`Esta cotización ya fue convertida en #${saved.convertedOrderCode}.`);
      return;
    }
    const newOrder = createOrderFromQuote({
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
      isTestOrder: saved.isTestQuote,
    });
    markQuoteConverted(saved.id, newOrder.orderCode);
    setDraft((d) => ({ ...d, status: 'converted', convertedOrderCode: newOrder.orderCode }));
    showToast(
      `¡Convertida en 1 clic! Se creó el Pedido #${newOrder.orderCode} en Agenda, Finanzas y Cocina KDS con los precios pactados.`,
    );
  };

  const addCustomItem = () => {
    const newItem: QuoteLineItem = {
      id: `qi-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      sectionGroup: 'III. Logística, Alquileres y Servicio',
      customName: '',
      description: '',
      pricingUnit: 'evento',
      quantity: 1,
      catalogUnitPrice: null,
      unitPriceOverride: 0,
      isCustomItem: true,
    };
    setDraft((d) => ({ ...d, items: [...d.items, newItem] }));
  };

  const addFromCatalog = (prod: (typeof catalogProducts)[number]) => {
    const defaultQty = prod.pricingUnit === 'persona' ? (draft.guestCount ?? 15) : 1;
    const sectionGroup =
      prod.groupLabel.includes('Logística')
        ? 'III. Logística, Alquileres y Servicio'
        : prod.groupLabel.includes('Complemento') || prod.groupLabel.includes('Boquitas')
          ? 'II. Complementos Opcionales'
          : 'I. Menú Principal (Plato Fuerte)';

    const newItem: QuoteLineItem = {
      id: `qi-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      sectionGroup,
      customName: prod.name,
      description: prod.description ?? '',
      pricingUnit: prod.pricingUnit,
      quantity: defaultQty,
      catalogUnitPrice: prod.price,
      unitPriceOverride: prod.price,
      isCustomItem: false,
    };
    setDraft((d) => ({ ...d, items: [...d.items, newItem] }));
    setShowCatalogPicker(false);
  };

  const updateItem = (id: string, patch: Partial<QuoteLineItem>) => {
    setDraft((d) => ({
      ...d,
      items: d.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  const removeItem = (id: string) => {
    setDraft((d) => ({ ...d, items: d.items.filter((it) => it.id !== id) }));
  };

  const filteredCatalog = catalogProducts.filter((p) => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return true;
    return `${p.name} ${p.groupLabel} ${p.sku}`.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold">Cotizador Formal y Exportación PDF Dual</h1>
          <p className="text-xs text-[#A69F92] mt-0.5">
            Agrega ítems del catálogo o personalizados, ajusta precios pactados, elige ISV opcional y exporta en Oscuro o Blanco.
          </p>
        </div>

        <button
          type="button"
          onClick={handleNewQuote}
          className="rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-bold px-4 py-2.5 text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Nueva Cotización
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs sm:text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Lista de Cotizaciones Guardadas */}
        <aside className="xl:col-span-4 space-y-2.5">
          <h2 className="text-xs uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
            Historial ({quotes.length})
          </h2>
          {quotes.map((q) => {
            const active = q.id === editingId;
            return (
              <div
                key={q.id}
                onClick={() => loadQuoteIntoEditor(q)}
                className={`rounded-2xl border p-4 cursor-pointer transition space-y-2 ${
                  active
                    ? 'border-[#D4AF37] bg-[#D4AF37]/12'
                    : 'border-white/10 bg-[#1E1C19] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#D4AF37] tabular-nums">
                    #{q.quoteCode}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      q.status === 'converted'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-white/10 text-[#F7F5F0]/80'
                    }`}
                  >
                    {q.status === 'converted' ? `Pedido #${q.convertedOrderCode}` : q.status}
                  </span>
                </div>
                <p className="text-sm font-semibold truncate">{q.customerName}</p>
                <p className="text-xs text-[#A69F92] truncate">{q.eventTitle}</p>
                <div className="flex items-center justify-between pt-1.5 border-t border-white/10 text-xs">
                  <span className="font-bold text-[#F7F5F0] tabular-nums">
                    {formatLempiras(q.totalAmount, true)}
                  </span>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      title="Duplicar variante"
                      onClick={() => {
                        const copy = duplicateQuote(q.id);
                        if (copy) {
                          loadQuoteIntoEditor(copy);
                          showToast(`Variante #${copy.quoteCode} creada.`);
                        }
                      }}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[#A69F92] hover:text-white cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Eliminar borrador"
                      onClick={() => {
                        deleteQuote(q.id);
                        if (editingId === q.id) handleNewQuote();
                      }}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-[#A69F92] hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </aside>

        {/* Constructor de Cotización */}
        <section className="xl:col-span-8 rounded-2xl border border-white/10 bg-[#1E1C19] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#D4AF37]" />
              <h2 className="font-serif text-lg font-semibold">
                {activeSavedQuote ? `Editando #${activeSavedQuote.quoteCode}` : 'Nueva Cotización'}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSave}
                className="rounded-xl border border-white/15 bg-[#141311] hover:border-[#D4AF37] px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#D4AF37]" /> Guardar
              </button>
              <Can permission="quotes:export_pdf">
                <button
                  type="button"
                  onClick={() => handleExportPdf('dark')}
                  className="rounded-xl border border-[#D4AF37]/45 bg-[#141311] hover:bg-[#D4AF37]/15 text-[#D4AF37] px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Moon className="w-3.5 h-3.5" /> PDF Oscuro
                </button>
                <button
                  type="button"
                  onClick={() => handleExportPdf('light')}
                  className="rounded-xl bg-[#F7F5F0] hover:bg-white text-[#141311] px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sun className="w-3.5 h-3.5" /> PDF Blanco
                </button>
              </Can>
            </div>
          </div>

          {/* Datos del Cliente y Evento */}
          {/* Datos del Cliente y Evento con efectos cristal y floating labels */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <GlassInput
              label="Nombre del Cliente"
              required
              value={draft.customerName}
              onChange={(e) => setDraft((d) => ({ ...d, customerName: e.target.value }))}
              icon={<User className="w-4 h-4" />}
            />
            <GlassInput
              label="Empresa o Institución (Opcional)"
              value={draft.companyName ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, companyName: e.target.value }))}
              icon={<Building className="w-4 h-4" />}
            />
            <GlassInput
              label="WhatsApp / Teléfono"
              type="tel"
              value={draft.customerPhone}
              onChange={(e) => setDraft((d) => ({ ...d, customerPhone: e.target.value }))}
              icon={<Phone className="w-4 h-4" />}
            />

            <div className="sm:col-span-2">
              <GlassInput
                label="Título del Evento o Propuesta"
                value={draft.eventTitle}
                onChange={(e) => setDraft((d) => ({ ...d, eventTitle: e.target.value }))}
                icon={<FileText className="w-4 h-4" />}
              />
            </div>

            <div className="rounded-xl border border-white/12 bg-white/[0.03] backdrop-blur-md p-2">
              <label className="block text-[10px] uppercase font-semibold text-[#D4AF37] px-1 mb-1">
                Tipo de Evento
              </label>
              <select
                value={draft.eventType}
                onChange={(e) => setDraft((d) => ({ ...d, eventType: e.target.value as EventType }))}
                className="w-full rounded-lg bg-[#141311] border border-white/10 px-2.5 py-1.5 text-xs text-[#F7F5F0] focus:border-[#D4AF37] focus:outline-none"
              >
                <option value="corporate">Corporativo / Catering</option>
                <option value="seasonal">Navideño</option>
                <option value="casual">Casual (Tacos/Pupusas)</option>
                <option value="boquitas">Boquitas</option>
                <option value="custom">Personalizado</option>
              </select>
            </div>

            <GlassInput
              label="Fecha del Evento"
              type="date"
              value={draft.eventDate}
              onChange={(e) => setDraft((d) => ({ ...d, eventDate: e.target.value }))}
              icon={<Calendar className="w-4 h-4" />}
            />

            <GlassInput
              label="Hora"
              type="time"
              value={draft.eventTime}
              onChange={(e) => setDraft((d) => ({ ...d, eventTime: e.target.value }))}
              icon={<Clock className="w-4 h-4" />}
            />

            <GlassInput
              label="Invitados estimados (pax)"
              type="number"
              min={1}
              value={draft.guestCount ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, guestCount: Number(e.target.value) || undefined }))}
              icon={<User className="w-4 h-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={draft.hasCateringMobilization}
                onChange={(e) => setDraft((d) => ({ ...d, hasCateringMobilization: e.target.checked }))}
                className="accent-[#D4AF37]"
              />
              <span>Incluye movilización / montaje en sitio</span>
            </label>
            {draft.hasCateringMobilization && (
              <div className="flex-1 min-w-[240px]">
                <GlassInput
                  label="Lugar del evento y notas de montaje"
                  value={draft.locationNotes ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, locationNotes: e.target.value }))}
                  icon={<MapPin className="w-4 h-4" />}
                />
              </div>
            )}
          </div>

          {/* Líneas de la Cotización */}
          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
                Ítems y Precios Específicos ({draft.items.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowCatalogPicker((v) => !v)}
                  className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#D4AF37] px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PackagePlus className="w-3.5 h-3.5" /> Importar del Catálogo
                </button>
                <button
                  type="button"
                  onClick={addCustomItem}
                  className="rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Ítem Personalizado Libre
                </button>
              </div>
            </div>

            {/* Selector rápido del catálogo */}
            {showCatalogPicker && (
              <div className="rounded-xl border border-[#D4AF37]/40 bg-[#141311] p-3.5 space-y-2.5">
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Buscar en el catálogo oficial..."
                  className="w-full rounded-lg bg-[#1E1C19] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
                />
                <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {filteredCatalog.slice(0, 20).map((prod) => (
                    <button
                      key={prod.sku}
                      type="button"
                      onClick={() => addFromCatalog(prod)}
                      className="text-left rounded-lg border border-white/10 hover:border-[#D4AF37] bg-[#1E1C19] px-3 py-2 text-xs flex justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate">{prod.name}</span>
                      <span className="font-bold text-[#D4AF37] tabular-nums shrink-0">
                        {formatLempiras(prod.price)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Filas editables */}
            <div className="space-y-2.5">
              {draft.items.map((item) => {
                const isPriceOverridden =
                  item.catalogUnitPrice !== null && item.unitPriceOverride !== item.catalogUnitPrice;
                const lineSubtotal = totals.itemTotals[item.id] ?? 0;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-white/10 bg-[#141311] p-3.5 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
                      <div className="sm:col-span-5 space-y-1.5">
                        <input
                          type="text"
                          value={item.customName}
                          onChange={(e) => updateItem(item.id, { customName: e.target.value })}
                          placeholder="Nombre del ítem..."
                          className="w-full rounded-lg bg-[#1E1C19] border border-white/15 px-2.5 py-1.5 text-xs font-semibold focus:border-[#D4AF37] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={item.description ?? ''}
                          onChange={(e) => updateItem(item.id, { description: e.target.value })}
                          placeholder="Detalle o especificaciones incluidas..."
                          className="w-full rounded-lg bg-[#1E1C19] border border-white/10 px-2.5 py-1 text-[11px] text-[#A69F92] focus:border-[#D4AF37] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <select
                          value={item.sectionGroup}
                          onChange={(e) => updateItem(item.id, { sectionGroup: e.target.value })}
                          className="w-full rounded-lg bg-[#1E1C19] border border-white/15 px-2 py-1.5 text-[11px]"
                        >
                          {SECTION_GROUPS.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2 grid grid-cols-2 gap-1">
                        <input
                          type="number"
                          min={0.5}
                          step="0.5"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(item.id, { quantity: Math.max(0.5, Number(e.target.value) || 1) })
                          }
                          title="Cantidad"
                          className="rounded-lg bg-[#1E1C19] border border-white/15 px-2 py-1.5 text-xs text-center tabular-nums"
                        />
                        <select
                          value={item.pricingUnit}
                          onChange={(e) =>
                            updateItem(item.id, {
                              pricingUnit: e.target.value as QuoteLineItem['pricingUnit'],
                            })
                          }
                          className="rounded-lg bg-[#1E1C19] border border-white/15 px-1 py-1.5 text-[10px]"
                        >
                          <option value="persona">p.p.</option>
                          <option value="evento">evto</option>
                          <option value="bandeja">band.</option>
                          <option value="combo">combo</option>
                          <option value="plato">plato</option>
                          <option value="unidad">ud</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2 flex items-center gap-1.5">
                        <div className="flex-1">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            disabled={!canOverridePrice && !item.isCustomItem}
                            value={item.unitPriceOverride}
                            onChange={(e) =>
                              updateItem(item.id, {
                                unitPriceOverride: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            title="Precio unitario pactado (L.)"
                            className="w-full rounded-lg bg-[#1E1C19] border border-[#D4AF37]/40 px-2 py-1.5 text-xs text-right font-bold text-[#D4AF37] tabular-nums disabled:opacity-50"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="p-1.5 text-[#A69F92] hover:text-red-400 cursor-pointer"
                          aria-label="Quitar ítem"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/5">
                      <span className="text-[#A69F92]">
                        {item.isCustomItem
                          ? 'Ítem personalizado'
                          : isPriceOverridden
                            ? `Precio ajustado (Catálogo: ${formatLempiras(item.catalogUnitPrice!)})`
                            : 'Precio oficial del catálogo'}
                      </span>
                      <span className="font-bold text-[#F7F5F0] tabular-nums">
                        Subtotal: {formatLempiras(lineSubtotal, true)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Condiciones, ISV Opcional y Conversión 1-Clic */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-white/10 items-start">
            <div className="md:col-span-7 space-y-2.5">
              <label className="block text-[11px] text-[#A69F92]">
                Protocolo de Contratación / Notas del PDF
              </label>
              <textarea
                rows={3}
                value={draft.termsNotes}
                onChange={(e) => setDraft((d) => ({ ...d, termsNotes: e.target.value }))}
                className="w-full rounded-xl bg-[#141311] border border-white/15 p-3 text-xs focus:border-[#D4AF37] focus:outline-none"
              />
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.applyIsv}
                  onChange={(e) => setDraft((d) => ({ ...d, applyIsv: e.target.checked }))}
                  className="accent-[#D4AF37] w-4 h-4"
                />
                <span>Calcular y desglosar ISV (15%) en esta cotización</span>
              </label>
            </div>

            <div className="md:col-span-5 rounded-2xl border border-[#D4AF37]/35 bg-[#141311] p-4 space-y-2.5">
              <div className="flex justify-between text-xs text-[#A69F92] tabular-nums">
                <span>Subtotal</span>
                <span>{formatLempiras(totals.subtotal, true)}</span>
              </div>
              <div className="flex justify-between text-xs text-[#A69F92] tabular-nums">
                <span>ISV (15%)</span>
                <span>{draft.applyIsv ? formatLempiras(totals.isvAmount, true) : 'No aplica'}</span>
              </div>
              <div className="flex justify-between text-lg font-extrabold text-[#D4AF37] border-t border-white/10 pt-2 tabular-nums">
                <span>TOTAL</span>
                <span>{formatLempiras(totals.totalAmount, true)}</span>
              </div>

              <Can permission="quotes:convert_order">
                <button
                  type="button"
                  onClick={handleConvertToOrder}
                  disabled={draft.items.length === 0 || draft.status === 'converted'}
                  className="w-full mt-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#141311] font-extrabold py-3 text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <ArrowRightCircle className="w-4 h-4" />
                  {draft.status === 'converted'
                    ? `Ya convertida (#${draft.convertedOrderCode})`
                    : 'Convertir en Pedido (1 Clic)'}
                </button>
              </Can>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
