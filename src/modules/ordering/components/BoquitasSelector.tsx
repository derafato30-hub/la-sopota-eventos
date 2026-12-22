import { useState } from 'react';
import { Plus, Minus, Sparkles, ChevronDown, ChevronUp, CheckCircle2, AlertTriangle } from 'lucide-react';
import { BOQUITAS_CATALOG } from '@/data/fullCatalogData';
import { useOverlayCatalogItems } from '@/lib/useLiveCatalog';
import { calculateTorrejasPricing, formatLempiras, TORREJAS_SKU, validateBoquitasOrder } from '@/lib/pricing';
import { useCartStore } from '../store/cartStore';

interface BoquitasSelectorProps {
  minUnits?: number;
  compact?: boolean;
}

export function BoquitasSelector({ minUnits = 25, compact = false }: BoquitasSelectorProps) {
  const { items, setBoquitaQuantity } = useCartStore();
  const liveBoquitas = useOverlayCatalogItems(BOQUITAS_CATALOG);
  const unitPrice = liveBoquitas[0]?.price ?? 20;

  const qtyBySku = new Map(
    items.filter((i) => i.categoryKind === 'boquita').map((i) => [i.sku, i.quantity]),
  );
  const torrejasQty = qtyBySku.get(TORREJAS_SKU) ?? 0;
  const torrejasCalc = calculateTorrejasPricing(torrejasQty, liveBoquitas.find((b) => b.sku === TORREJAS_SKU)?.price ?? 30);

  const regularUnits = Array.from(qtyBySku.entries())
    .filter(([sku]) => sku !== TORREJAS_SKU)
    .reduce((sum, [, n]) => sum + n, 0);
  const validation = validateBoquitasOrder(regularUnits, unitPrice, minUnits);
  const combinedSubtotal = validation.subtotal + torrejasCalc.lineTotal;
  const progressPct = Math.min(100, Math.round((regularUnits / minUnits) * 100));

  const onlyValidTorrejas = regularUnits === 0 && torrejasQty >= 6;
  const overallValid =
    (regularUnits === 0 || validation.isValidMinimum) &&
    (torrejasQty === 0 || torrejasCalc.isValidMinimum) &&
    (regularUnits > 0 || torrejasQty > 0);

  const renderGroup = (group: 'Saladas' | 'Dulces') => {
    const list = liveBoquitas.filter((b) => b.group === group);
    return (
      <div className="space-y-2.5">
        <h4 className="text-xs uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
          {group === 'Saladas'
            ? `Boquitas Saladas · ${formatLempiras(unitPrice)} c/u`
            : `Boquitas Dulces · ${formatLempiras(unitPrice)} c/u`}
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {list.map((boq) => {
            const qty = qtyBySku.get(boq.sku) ?? 0;
            const isTorrejas = boq.sku === TORREJAS_SKU;
            const tInfo = isTorrejas ? calculateTorrejasPricing(qty, boq.price) : null;
            return (
              <div
                key={boq.sku}
                className={`rounded-xl border px-3.5 py-3 flex items-center justify-between gap-2 transition ${
                  qty > 0
                    ? isTorrejas && !tInfo?.isValidMinimum
                      ? 'border-amber-500/60 bg-amber-500/10'
                      : 'border-[#D4AF37]/60 bg-[#D4AF37]/10'
                    : 'border-white/10 bg-[#141311]/90'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F7F5F0]">{boq.name}</p>
                  {isTorrejas ? (
                    <div className="text-[11px] text-[#A69F92] space-y-0.5 mt-0.5">
                      <p className="tabular-nums">
                        Mín. 6: L. {boq.price} c/u · 12: L. 325 · 13+: L. 27 c/u
                      </p>
                      {qty > 0 && tInfo && (
                        <p
                          className={`font-semibold tabular-nums ${
                            tInfo.isValidMinimum ? 'text-[#D4AF37]' : 'text-amber-300'
                          }`}
                        >
                          {tInfo.isValidMinimum
                            ? `${tInfo.tierLabel} · Total ${formatLempiras(tInfo.lineTotal)}`
                            : `Faltan ${tInfo.missingUnits} para mínimo de 6`}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#A69F92] tabular-nums">{formatLempiras(boq.price)} c/u</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBoquitaQuantity(boq.sku, boq.name, boq.price, qty - 5)}
                    disabled={qty === 0}
                    title="Restar 5"
                    className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-white/5 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                  >
                    -5
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoquitaQuantity(boq.sku, boq.name, boq.price, qty - 1)}
                    disabled={qty === 0}
                    aria-label={`Restar ${boq.name}`}
                    className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-7 text-center text-sm font-bold tabular-nums">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setBoquitaQuantity(boq.sku, boq.name, boq.price, qty + 1)}
                    aria-label={`Sumar ${boq.name}`}
                    className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/35 text-[#D4AF37] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoquitaQuantity(boq.sku, boq.name, boq.price, qty + 5)}
                    title="Sumar 5"
                    className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-[#D4AF37]/20 hover:bg-[#D4AF37]/35 text-[#D4AF37] cursor-pointer"
                  >
                    +5
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {!compact && (
        <div className="rounded-2xl overflow-hidden border border-[#D4AF37]/25 bg-[#1E1C19] grid md:grid-cols-5 items-center">
          <img
            src="/media/boquitas-navidenas.jpg"
            alt="Boquitas Navideñas La Sopota"
            className="w-full h-44 md:h-full object-cover md:col-span-2"
          />
          <div className="p-5 md:col-span-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              A solo L. 20 c/u
            </span>
            <h2 className="font-serif text-2xl font-semibold mt-1">Boquitas Navideñas</h2>
            <p className="text-sm text-[#A69F92] mt-1.5">
              Combina saladas y dulces libremente. Pedido mínimo de{' '}
              <strong className="text-[#F7F5F0]">{minUnits} unidades</strong> ({formatLempiras(minUnits * 20)}).
            </p>
          </div>
        </div>
      )}

      {/* Barra de progreso de mínimo 25 (o mínimo 6 en Torrejas) */}
      <div
        className={`rounded-xl border p-4 ${
          regularUnits === 0 && torrejasQty === 0
            ? 'border-white/10 bg-[#1E1C19]'
            : overallValid
              ? 'border-emerald-500/35 bg-emerald-500/10'
              : 'border-amber-500/35 bg-amber-500/10'
        }`}
      >
        <div className="flex items-center justify-between text-xs sm:text-sm font-medium mb-2">
          <span className="inline-flex items-center gap-2">
            {overallValid ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                {onlyValidTorrejas ? (
                  <>
                    ¡Mínimo cumplido! Llevas <strong className="tabular-nums">{torrejasQty}</strong> Torrejas
                  </>
                ) : (
                  <>
                    ¡Mínimo cumplido! Llevas <strong className="tabular-nums">{regularUnits}</strong> boquitas
                    {torrejasQty > 0 ? ` + ${torrejasQty} Torrejas` : ''}
                  </>
                )}
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                {torrejasQty > 0 && !torrejasCalc.isValidMinimum
                  ? `Torrejas: llevas ${torrejasQty} de 6 (faltan ${torrejasCalc.missingUnits})`
                  : regularUnits === 0
                    ? `Elige al menos ${minUnits} boquitas (o mín. 6 Torrejas)`
                    : `Llevas ${regularUnits} de ${minUnits} — te faltan ${validation.missingUnits} boquitas`}
              </>
            )}
          </span>
          <span className="font-bold text-[#D4AF37] tabular-nums">
            {formatLempiras(combinedSubtotal)}
          </span>
        </div>
        <div className="h-2 rounded-full bg-black/40 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              overallValid ? 'bg-emerald-400' : 'bg-[#D4AF37]'
            }`}
            style={{ width: `${onlyValidTorrejas ? 100 : progressPct}%` }}
          />
        </div>
      </div>

      {renderGroup('Saladas')}
      {renderGroup('Dulces')}
    </div>
  );
}

/**
 * Pregunta contextual de Upsell de Boquitas para Navideño, Corporativo y Eventos Casuales.
 */
export function BoquitasUpsellBanner({ minUnits = 25 }: { minUnits?: number }) {
  const [expanded, setExpanded] = useState(false);
  const totalBoquitas = useCartStore((s) =>
    s.items.filter((i) => i.categoryKind === 'boquita').reduce((sum, i) => sum + i.quantity, 0),
  );

  return (
    <div className="mt-8 rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#1E1C19] to-[#282520] p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <img
            src="/media/boquitas-navidenas.jpg"
            alt="Boquitas Navideñas"
            className="w-16 h-16 rounded-xl object-cover border border-[#D4AF37]/30 shrink-0"
          />
          <div>
            <span className="text-[11px] uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
              Sugerencia para recibir a tus invitados
            </span>
            <h3 className="font-serif text-lg font-semibold mt-0.5">
              ¿Necesitas Boquitas para tu evento?
            </h3>
            <p className="text-xs text-[#A69F92] mt-1">
              Deditos de queso, mini pizzas, catrachitas, rollitos y postres a{' '}
              <strong className="text-[#F7F5F0]">L. 20 c/u</strong> (mín. {minUnits} uds).
              {totalBoquitas > 0 && (
                <span className="ml-2 inline-block text-emerald-400 font-semibold">
                  · {totalBoquitas} agregadas
                </span>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] font-semibold px-4 py-2.5 text-xs sm:text-sm transition shrink-0 cursor-pointer"
        >
          {expanded ? 'Ocultar Boquitas' : totalBoquitas > 0 ? 'Editar Boquitas' : 'Sí, ver Boquitas'}
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {expanded && (
        <div className="mt-5 pt-5 border-t border-white/10">
          <BoquitasSelector minUnits={minUnits} compact />
        </div>
      )}
    </div>
  );
}
