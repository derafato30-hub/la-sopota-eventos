import { useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  PlusCircle,
  Calendar,
  Clock,
  User,
  Phone,
  DollarSign,
  FileText,
  MapPin,
  Plus,
  Minus,
  Trash2,
  SlidersHorizontal,
  Search,
  Sparkles,
  ShoppingBag,
} from 'lucide-react';
import { CHRISTMAS_COMBOS, type CatalogProductItem } from '@/data/fullCatalogData';
import { useDynamicCatalogStore } from '@/lib/dynamicCatalogStore';
import { calculateTorrejasPricing, formatLempiras, roundMoney, TORREJAS_SKU } from '@/lib/pricing';
import { ComboConfiguratorModal } from '@/modules/ordering/components/ComboConfiguratorModal';
import type { CartItem } from '@/modules/ordering/store/cartStore';
import type { EventType } from '@/types/domain';
import { useOpsStore } from '../store/opsStore';
import { GlassInput, GlassTextarea } from '@/lib/components/GlassInput';

interface ManualOrderModalProps {
  isSandboxAccount: boolean;
  onClose: () => void;
}

type CatalogTab = 'combos' | 'alacarte' | 'boquitas' | 'casual' | 'all';

const EVENT_TYPE_OPTIONS: Array<{ id: EventType; label: string }> = [
  { id: 'seasonal', label: 'Navideño' },
  { id: 'corporate', label: 'Corporativo' },
  { id: 'casual', label: 'Casual' },
  { id: 'boquitas', label: 'Boquitas' },
  { id: 'custom', label: 'Especial' },
];

const CATALOG_TABS: Array<{ id: CatalogTab; label: string }> = [
  { id: 'combos', label: 'Combos' },
  { id: 'alacarte', label: 'Arma tu Cena' },
  { id: 'boquitas', label: 'Boquitas' },
  { id: 'casual', label: 'Tacos/Pupusas' },
  { id: 'all', label: 'Todos' },
];

export function ManualOrderModal({ isSandboxAccount, onClose }: ManualOrderModalProps) {
  const createManualOrder = useOpsStore((s) => s.createManualOrder);
  const catalogProducts = useDynamicCatalogStore((s) => s.products);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [eventType, setEventType] = useState<EventType>('seasonal');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [eventTime, setEventTime] = useState('16:00');
  const [hasCateringMobilization, setHasCateringMobilization] = useState(false);
  const [locationNotes, setLocationNotes] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [notes, setNotes] = useState('');

  const [catalogTab, setCatalogTab] = useState<CatalogTab>('combos');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [items, setItems] = useState<CartItem[]>([]);
  const [comboModalState, setComboModalState] = useState<
    | { mode: 'add'; combo: CatalogProductItem }
    | {
        mode: 'edit';
        itemId: string;
        combo: CatalogProductItem;
        initialQuantity: number;
        initialProteins?: Array<{ key: string; count: number }>;
        initialSides?: Array<{ optionKey: string }>;
      }
    | null
  >(null);

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return catalogProducts.filter((p) => {
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          (p.groupLabel ?? '').toLowerCase().includes(q)
        );
      }
      if (catalogTab === 'all') return true;
      if (catalogTab === 'combos') return p.groupLabel === 'Combos Navideños';
      if (catalogTab === 'boquitas') return p.menuSlug === 'boquitas-navidenas';
      if (catalogTab === 'casual') return p.menuSlug === 'eventos-casuales';
      return (
        p.menuSlug === 'navidad-2026' &&
        p.groupLabel !== 'Combos Navideños'
      );
    });
  }, [catalogProducts, catalogTab, catalogSearch]);

  const syncItemsAndTotal = (nextItems: CartItem[]) => {
    setItems(nextItems);
    if (nextItems.length > 0) {
      const sum = roundMoney(nextItems.reduce((acc, it) => acc + it.lineTotal, 0));
      setTotalAmount(String(sum));
    } else {
      setTotalAmount('');
    }
  };

  const handlePickProduct = (prod: (typeof catalogProducts)[number]) => {
    const comboDef = CHRISTMAS_COMBOS.find((c) => c.sku === prod.sku);
    if (comboDef || prod.groupLabel === 'Combos Navideños') {
      setComboModalState({ mode: 'add', combo: comboDef ?? prod });
      return;
    }

    // Si el plato no es combo y ya existe en la lista, sumar +1 en lugar de duplicar fila
    const existing = items.find((it) => it.sku === prod.sku && it.categoryKind !== 'christmas_combo');
    if (existing) {
      handleAdjustItemQty(existing.id, 1);
      return;
    }

    const qty = prod.sku === TORREJAS_SKU ? 6 : 1;
    const categoryKind: CartItem['categoryKind'] =
      prod.menuSlug === 'boquitas-navidenas'
        ? 'boquita'
        : prod.menuSlug === 'corporativos'
          ? 'corporate_package'
          : prod.menuSlug === 'eventos-casuales'
            ? 'casual_plate'
            : prod.groupLabel === 'Cenas Personales'
              ? 'christmas_personal'
              : 'christmas_alacarte';

    let unitPrice = prod.price;
    let lineTotal = roundMoney(prod.price * qty);
    let details: string[] = [];

    if (prod.sku === TORREJAS_SKU) {
      const t = calculateTorrejasPricing(qty, prod.price);
      unitPrice = t.effectiveUnitPrice;
      lineTotal = t.lineTotal;
      details = [t.tierLabel];
    }

    const newItem: CartItem = {
      id: `man-item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sku: prod.sku,
      menuSlug: prod.menuSlug,
      eventType,
      categoryKind,
      name: prod.name,
      details,
      quantity: qty,
      unitPrice,
      servingsPax: prod.servingsPax,
      lineTotal,
    };

    syncItemsAndTotal([...items, newItem]);
  };

  const handleAdjustItemQty = (itemId: string, delta: number) => {
    const next = items
      .map((it) => {
        if (it.id !== itemId) return it;
        const nextQty = it.quantity + delta;
        if (nextQty <= 0) return null;
        if (it.sku === TORREJAS_SKU) {
          const t = calculateTorrejasPricing(nextQty);
          return {
            ...it,
            quantity: nextQty,
            unitPrice: t.effectiveUnitPrice,
            lineTotal: t.lineTotal,
            details: [t.tierLabel],
          };
        }
        return {
          ...it,
          quantity: nextQty,
          lineTotal: roundMoney(it.unitPrice * nextQty),
        };
      })
      .filter((x): x is CartItem => x !== null);
    syncItemsAndTotal(next);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericTotal = Number(totalAmount);
    const derivedDesc =
      itemDescription.trim() ||
      items.map((it) => `${it.quantity}x ${it.name}`).join(', ');
    if (!customerName.trim() || !derivedDesc || Number.isNaN(numericTotal) || numericTotal <= 0) {
      return;
    }

    createManualOrder({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      eventType,
      eventDate,
      eventTime,
      hasCateringMobilization,
      locationNotes: hasCateringMobilization ? locationNotes.trim() : undefined,
      itemDescription: derivedDesc,
      totalAmount: numericTotal,
      items: items.length > 0 ? items : undefined,
      notes: notes.trim() || undefined,
      isTestOrder: isSandboxAccount,
    });
    onClose();
  };

  const modalNode = (
    <div className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl max-h-[92dvh] rounded-t-[2rem] sm:rounded-[2rem] border border-white/15 bg-[#161411]/95 backdrop-blur-2xl overflow-hidden shadow-2xl shadow-black/80 flex flex-col oneui-enter">
        {/* Handle visual móvil estilo Samsung One UI */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <span className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Encabezado */}
        <div className="px-5 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center">
              <PlusCircle className="w-5 h-5 text-[#D4AF37]" />
            </span>
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#D4AF37] font-bold">
                Nuevo Pedido
              </p>
              <h2 className="font-serif text-lg sm:text-xl font-semibold leading-tight">
                Registrar Pedido Manual
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="oneui-press p-2 rounded-2xl bg-white/5 hover:bg-white/15 text-[#A69F92] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contenido scrollable */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
          <div className="p-4 sm:p-5 space-y-4 flex-1">
            {/* Tarjeta 1: Cliente y Fecha */}
            <section className="rounded-3xl oneui-glass p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <GlassInput
                  label="Nombre del cliente / Empresa"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  icon={<User className="w-4 h-4" />}
                />
                <GlassInput
                  label="Teléfono WhatsApp"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  icon={<Phone className="w-4 h-4" />}
                />
              </div>

              {/* Píldoras One UI para Tipo de Evento */}
              <div className="space-y-1.5">
                <span className="block text-[10px] uppercase tracking-wider text-[#A69F92] font-semibold px-1">
                  Tipo de Evento
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {EVENT_TYPE_OPTIONS.map((opt) => {
                    const active = eventType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setEventType(opt.id)}
                        className={`oneui-press shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                          active
                            ? 'bg-[#D4AF37] text-[#141311] border-[#D4AF37] shadow-sm shadow-[#D4AF37]/25'
                            : 'bg-[#141311]/75 text-[#A69F92] border-white/10 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <GlassInput
                  label="Fecha"
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  icon={<Calendar className="w-4 h-4" />}
                />
                <GlassInput
                  label="Hora"
                  type="time"
                  required
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  icon={<Clock className="w-4 h-4" />}
                />
              </div>
            </section>

            {/* Tarjeta 2: Selector Visual de Menú (estilo cliente) */}
            <section className="rounded-3xl oneui-glass-gold p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                  <h3 className="text-xs sm:text-sm font-bold text-[#F7F5F0] uppercase tracking-wider">
                    Armar Menú ({items.length})
                  </h3>
                </div>
                <div className="relative w-full sm:w-52">
                  <Search className="w-3.5 h-3.5 text-[#A69F92] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Buscar plato o combo..."
                    className="w-full rounded-2xl bg-[#141311]/85 border border-white/15 pl-8 pr-3 py-1.5 text-xs focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              </div>

              {/* Pestañas de categoría */}
              {!catalogSearch.trim() && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {CATALOG_TABS.map((tab) => {
                    const active = catalogTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCatalogTab(tab.id)}
                        className={`oneui-press shrink-0 rounded-full px-3 py-1 text-[11px] font-bold border transition cursor-pointer ${
                          active
                            ? 'bg-white text-[#141311] border-white'
                            : 'bg-[#141311]/70 text-[#A69F92] border-white/10 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Tarjetas táctiles de productos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {filteredProducts.map((prod) => {
                  const isCombo =
                    prod.groupLabel === 'Combos Navideños' ||
                    CHRISTMAS_COMBOS.some((c) => c.sku === prod.sku);
                  return (
                    <button
                      key={prod.sku}
                      type="button"
                      onClick={() => handlePickProduct(prod)}
                      className="oneui-press text-left rounded-2xl border border-white/10 bg-[#141311]/80 hover:border-[#D4AF37]/60 px-3 py-2.5 flex items-center justify-between gap-2 transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F7F5F0] truncate">
                          {prod.name}
                        </p>
                        <p className="text-[11px] font-bold text-[#D4AF37] tabular-nums">
                          {formatLempiras(prod.price)}
                          {isCombo && (
                            <span className="text-[10px] font-normal text-[#A69F92] ml-1.5">
                              · Configura guarniciones
                            </span>
                          )}
                        </p>
                      </div>
                      <span className="shrink-0 w-7 h-7 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center">
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Ítems agregados */}
              {items.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <p className="text-[10px] uppercase tracking-wider text-[#D4AF37] font-bold flex items-center gap-1.5">
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Ítems en este pedido ({items.length})
                  </p>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {items.map((it) => {
                      const comboDef =
                        it.categoryKind === 'christmas_combo'
                          ? CHRISTMAS_COMBOS.find((c) => c.sku === it.sku)
                          : undefined;
                      return (
                        <div
                          key={it.id}
                          className="rounded-2xl border border-white/10 bg-[#141311]/90 p-3 text-xs space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-[#F7F5F0] leading-snug">{it.name}</p>
                              {it.details.length > 0 && (
                                <p className="text-[11px] text-[#A69F92] leading-snug mt-0.5">
                                  {it.details.join(' · ')}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <div className="inline-flex items-center rounded-xl border border-white/10 bg-[#1E1C19]">
                                <button
                                  type="button"
                                  onClick={() => handleAdjustItemQty(it.id, -1)}
                                  className="p-1.5 text-[#A69F92] hover:text-white cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="px-2 font-bold tabular-nums">{it.quantity}</span>
                                <button
                                  type="button"
                                  onClick={() => handleAdjustItemQty(it.id, 1)}
                                  className="p-1.5 text-[#A69F92] hover:text-white cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <span className="font-extrabold text-[#D4AF37] tabular-nums min-w-[62px] text-right">
                                {formatLempiras(it.lineTotal)}
                              </span>
                              <button
                                type="button"
                                onClick={() => syncItemsAndTotal(items.filter((x) => x.id !== it.id))}
                                className="p-1.5 text-red-400 hover:bg-red-500/15 rounded-xl cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {comboDef && (
                            <div className="flex justify-end pt-1.5 border-t border-white/5">
                              <button
                                type="button"
                                onClick={() => {
                                  const meta = it.meta as
                                    | {
                                        selectedProteins?: Array<{ key: string; count: number }>;
                                        selectedSides?: Array<{ optionKey: string }>;
                                      }
                                    | undefined;
                                  setComboModalState({
                                    mode: 'edit',
                                    itemId: it.id,
                                    combo: comboDef,
                                    initialQuantity: it.quantity,
                                    initialProteins: meta?.selectedProteins,
                                    initialSides: meta?.selectedSides,
                                  });
                                }}
                                className="oneui-press rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/40 text-[#D4AF37] font-bold px-3 py-1.5 text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                Cambiar Guarniciones / Proteína
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Tarjeta 3: Total, logística y notas */}
            <section className="rounded-3xl oneui-glass p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <GlassInput
                  label={items.length > 0 ? 'Descripción breve (opcional)' : 'Descripción del pedido o menú'}
                  required={items.length === 0}
                  value={itemDescription}
                  onChange={(e) => setItemDescription(e.target.value)}
                  icon={<FileText className="w-4 h-4" />}
                />

                <GlassInput
                  label="Total acordado (Lempiras)"
                  type="number"
                  min={1}
                  step="0.01"
                  required
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  icon={<DollarSign className="w-4 h-4" />}
                />
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#141311]/60 p-3 space-y-2.5">
                <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
                  <span className="font-medium text-[#F7F5F0]">
                    Incluye movilización / catering en sitio
                  </span>
                  <input
                    type="checkbox"
                    checked={hasCateringMobilization}
                    onChange={(e) => setHasCateringMobilization(e.target.checked)}
                    className="accent-[#D4AF37] w-4 h-4 rounded"
                  />
                </label>

                {hasCateringMobilization && (
                  <GlassInput
                    label="Lugar de entrega o montaje"
                    value={locationNotes}
                    onChange={(e) => setLocationNotes(e.target.value)}
                    icon={<MapPin className="w-4 h-4" />}
                  />
                )}
              </div>

              <GlassTextarea
                label="Notas internas / cocina (opcional)"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </section>
          </div>

          {/* Footer fijo estilo Samsung One UI */}
          <div className="px-5 py-3.5 border-t border-white/10 bg-[#141311]/95 backdrop-blur-xl flex items-center justify-between gap-3 shrink-0">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-[#A69F92]">
                Total Pedido
              </span>
              <span className="text-base sm:text-lg font-extrabold text-[#D4AF37] tabular-nums">
                {Number(totalAmount) > 0 ? formatLempiras(Number(totalAmount)) : 'L. 0'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="oneui-press rounded-2xl border border-white/15 px-4 py-2.5 text-xs font-semibold cursor-pointer hover:bg-white/5 transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="oneui-press rounded-2xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-extrabold px-5 py-2.5 text-xs sm:text-sm cursor-pointer shadow-lg shadow-[#D4AF37]/20 transition"
              >
                Guardar Pedido
              </button>
            </div>
          </div>
        </form>
      </div>

      {comboModalState && (
        <ComboConfiguratorModal
          combo={comboModalState.combo}
          initialQuantity={
            comboModalState.mode === 'edit' ? comboModalState.initialQuantity : 1
          }
          initialProteins={
            comboModalState.mode === 'edit' ? comboModalState.initialProteins : undefined
          }
          initialSides={
            comboModalState.mode === 'edit' ? comboModalState.initialSides : undefined
          }
          confirmLabel={
            comboModalState.mode === 'edit'
              ? 'Guardar Cambios del Combo'
              : 'Agregar Combo al Pedido'
          }
          onClose={() => setComboModalState(null)}
          onConfirm={({
            combo,
            quantity,
            selectedProteins,
            selectedSides,
            unitSurcharge,
            unitFinalPrice,
          }) => {
            const proteinSummary =
              selectedProteins.length > 0
                ? [
                    `Proteína: ${selectedProteins
                      .map((p) => (p.count > 1 ? `${p.count}x ${p.name}` : p.name))
                      .join(' + ')}`,
                  ]
                : [];
            const details = [
              ...proteinSummary,
              ...selectedSides.map((s) =>
                s.isPremium && s.surchargePer5Pax > 0 ? `${s.name} (Premium)` : s.name,
              ),
            ];
            const meta = {
              selectedProteins,
              selectedSides,
              unitSurcharge,
            };

            if (comboModalState.mode === 'edit') {
              const next = items.map((it) =>
                it.id === comboModalState.itemId
                  ? {
                      ...it,
                      quantity,
                      unitPrice: roundMoney(unitFinalPrice),
                      lineTotal: roundMoney(unitFinalPrice * quantity),
                      details,
                      meta,
                    }
                  : it,
              );
              syncItemsAndTotal(next);
            } else {
              const newItem: CartItem = {
                id: `man-combo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                sku: combo.sku,
                menuSlug: 'navidad-2026',
                eventType,
                categoryKind: 'christmas_combo',
                name: combo.name,
                details,
                quantity,
                unitPrice: roundMoney(unitFinalPrice),
                servingsPax: combo.servingsPax,
                lineTotal: roundMoney(unitFinalPrice * quantity),
                meta,
              };
              syncItemsAndTotal([...items, newItem]);
            }
            setComboModalState(null);
          }}
        />
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
