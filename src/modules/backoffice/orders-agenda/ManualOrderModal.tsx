import { useState, type FormEvent } from 'react';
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

  const [items, setItems] = useState<CartItem[]>([]);
  const [selectedSku, setSelectedSku] = useState<string>(() => catalogProducts[0]?.sku ?? '');
  const [addQty, setAddQty] = useState('1');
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

  const syncItemsAndTotal = (nextItems: CartItem[]) => {
    setItems(nextItems);
    if (nextItems.length > 0) {
      const sum = roundMoney(nextItems.reduce((acc, it) => acc + it.lineTotal, 0));
      setTotalAmount(String(sum));
    } else {
      setTotalAmount('');
    }
  };

  const handleAddFromCatalog = () => {
    const prod = catalogProducts.find((p) => p.sku === selectedSku);
    if (!prod) return;

    const comboDef = CHRISTMAS_COMBOS.find((c) => c.sku === prod.sku);
    if (comboDef || prod.groupLabel === 'Combos Navideños') {
      setComboModalState({ mode: 'add', combo: comboDef ?? prod });
      return;
    }

    const qty = Math.max(1, parseInt(addQty, 10) || 1);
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
    setAddQty('1');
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

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-3xl border border-white/15 bg-[#1E1C19]/95 backdrop-blur-2xl overflow-hidden shadow-2xl shadow-black/60 oneui-enter">
        <div className="px-5 py-4 border-b border-white/10 bg-[#141311]/80 backdrop-blur-md flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="font-serif text-lg font-semibold">Registrar Pedido Manual</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/15 text-[#A69F92] cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 max-h-[84vh] overflow-y-auto">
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-white/12 bg-white/[0.03] backdrop-blur-md p-2">
              <label className="block text-[10px] uppercase font-semibold text-[#D4AF37] px-1 mb-1">
                Tipo de Evento
              </label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as EventType)}
                className="w-full rounded-lg bg-[#141311] border border-white/10 px-2.5 py-1.5 text-xs text-[#F7F5F0] focus:border-[#D4AF37] focus:outline-none"
              >
                <option value="seasonal">Navideño</option>
                <option value="corporate">Corporativo</option>
                <option value="casual">Casual (Tacos/Pupusas)</option>
                <option value="boquitas">Boquitas</option>
                <option value="custom">Personalizado</option>
              </select>
            </div>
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

          {/* Armador rápido desde Catálogo (igual que el cliente) */}
          <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#141311]/75 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#D4AF37] uppercase tracking-wider">
                Armar Menú del Pedido ({items.length})
              </p>
              <span className="text-[11px] text-[#A69F92]">
                Los combos abren el selector de proteínas y guarniciones
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={selectedSku}
                onChange={(e) => setSelectedSku(e.target.value)}
                className="flex-1 min-w-0 rounded-xl bg-[#1E1C19] border border-white/15 px-3 py-2 text-xs text-[#F7F5F0]"
              >
                {catalogProducts.map((p) => (
                  <option key={p.sku} value={p.sku}>
                    {p.name} ({formatLempiras(p.price)})
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  value={addQty}
                  onChange={(e) => setAddQty(e.target.value)}
                  className="w-16 rounded-xl bg-[#1E1C19] border border-white/15 px-2 py-2 text-xs text-center font-bold tabular-nums"
                  title="Cantidad"
                />
                <button
                  type="button"
                  onClick={handleAddFromCatalog}
                  className="flex-1 sm:flex-initial rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-extrabold px-4 py-2 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer oneui-press"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar
                </button>
              </div>
            </div>

            {items.length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {items.map((it) => {
                  const comboDef =
                    it.categoryKind === 'christmas_combo'
                      ? CHRISTMAS_COMBOS.find((c) => c.sku === it.sku)
                      : undefined;
                  return (
                    <div
                      key={it.id}
                      className="rounded-xl border border-white/10 bg-[#1E1C19] p-2.5 text-xs space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#F7F5F0] truncate">{it.name}</p>
                          {it.details.length > 0 && (
                            <p className="text-[10px] text-[#A69F92] leading-snug">
                              {it.details.join(' · ')}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#141311]">
                            <button
                              type="button"
                              onClick={() => handleAdjustItemQty(it.id, -1)}
                              className="p-1 text-[#A69F92] hover:text-white cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 font-bold tabular-nums">{it.quantity}</span>
                            <button
                              type="button"
                              onClick={() => handleAdjustItemQty(it.id, 1)}
                              className="p-1 text-[#A69F92] hover:text-white cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="font-bold text-[#D4AF37] tabular-nums min-w-[60px] text-right">
                            {formatLempiras(it.lineTotal)}
                          </span>
                          <button
                            type="button"
                            onClick={() => syncItemsAndTotal(items.filter((x) => x.id !== it.id))}
                            className="p-1 text-red-400 hover:bg-red-500/15 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {comboDef && (
                        <div className="flex justify-end pt-1 border-t border-white/5">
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
                            className="rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/40 text-[#D4AF37] font-bold px-2.5 py-1 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3 h-3" />
                            Cambiar Guarniciones / Proteína
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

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

          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2">
            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={hasCateringMobilization}
                onChange={(e) => setHasCateringMobilization(e.target.checked)}
                className="accent-[#D4AF37] w-4 h-4"
              />
              <span>Incluye movilización / servicio de catering en sitio</span>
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

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold cursor-pointer hover:bg-white/5 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-bold px-5 py-2.5 text-xs sm:text-sm cursor-pointer shadow-lg shadow-[#D4AF37]/15 transition oneui-press"
            >
              Guardar Pedido
            </button>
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
}
