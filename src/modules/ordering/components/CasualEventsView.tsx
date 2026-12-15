import { useState } from 'react';
import { Plus, Check, ChevronDown, ChevronUp, MapPin, PackageCheck, Flame } from 'lucide-react';
import { CASUAL_PLATES, TACO_MEAT_CHOICES, type CatalogProductItem } from '@/data/fullCatalogData';
import { evaluateCasualOrderModality, formatLempiras } from '@/lib/pricing';
import { useOverlayCatalogItems } from '@/lib/useLiveCatalog';
import { useDynamicCatalogStore } from '@/lib/dynamicCatalogStore';
import { useCartStore } from '../store/cartStore';
import { BoquitasUpsellBanner } from './BoquitasSelector';

export function CasualEventsView({ onsiteThreshold = 25 }: { onsiteThreshold?: number }) {
  const { items, addItem } = useCartStore();
  const liveCasualPlates = useOverlayCatalogItems(CASUAL_PLATES);
  const rulesByMenu = useDynamicCatalogStore((s) => s.rulesByMenu);
  const showBoquitasUpsell = rulesByMenu['eventos-casuales']?.enableBoquitasUpsell ?? true;
  const boquitasMin = rulesByMenu['boquitas-navidenas']?.minQuantity ?? 25;
  const [expandedSku, setExpandedSku] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [meatChoices, setMeatChoices] = useState<Record<string, string[]>>({
    'CAS-PLATO-2': ['Res asado', 'Al pastor (cerdo)'],
    'CAS-PLATO-3': ['Res asado', 'Al pastor (cerdo)', 'Pollo'],
  });
  const [justAddedSku, setJustAddedSku] = useState<string | null>(null);

  const totalCasualPlates = items
    .filter((i) => i.categoryKind === 'casual_plate')
    .reduce((sum, i) => sum + i.quantity, 0);

  const modality = evaluateCasualOrderModality(totalCasualPlates, onsiteThreshold);
  const progressPct = Math.min(100, Math.round((totalCasualPlates / onsiteThreshold) * 100));

  const getQty = (sku: string) => quantities[sku] ?? 5;

  const handleSetMeatAt = (sku: string, idx: number, meat: string) => {
    setMeatChoices((prev) => {
      const current = [...(prev[sku] ?? [])];
      current[idx] = meat;
      return { ...prev, [sku]: current };
    });
  };

  const handleAddPlate = (plate: CatalogProductItem) => {
    const qty = Math.max(1, getQty(plate.sku));
    const chosenMeats = plate.meatChoiceCount ? (meatChoices[plate.sku] ?? []) : [];
    const details =
      chosenMeats.length > 0
        ? [`Carnes elegidas: ${chosenMeats.join(', ')}`, 'Incluye barra completa, platos, servilletas y bolsas']
        : ['Incluye acompañamientos completos, platos, servilletas y bolsas'];

    addItem({
      sku: plate.sku,
      menuSlug: 'eventos-casuales',
      eventType: 'casual',
      categoryKind: 'casual_plate',
      name: plate.name,
      subtitle: plate.subGroup,
      details,
      quantity: qty,
      unitPrice: plate.price,
      servingsPax: 1,
      meta: { chosenMeats },
    });

    setJustAddedSku(plate.sku);
    window.setTimeout(() => setJustAddedSku((cur) => (cur === plate.sku ? null : cur)), 1400);
  };

  return (
    <div className="space-y-6">
      {/* Barra Inteligente de Umbral 25 Platos */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 transition ${
          modality.canPrepareOnsite
            ? 'border-[#D4AF37]/50 bg-[#D4AF37]/12'
            : 'border-white/15 bg-[#1E1C19]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
          <div className="flex items-start gap-2.5">
            {modality.canPrepareOnsite ? (
              <MapPin className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
            ) : (
              <PackageCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="text-sm font-semibold text-[#F7F5F0]">
                {modality.canPrepareOnsite
                  ? `¡Desbloqueado! Llevas ${totalCasualPlates} platos — Puedes solicitar preparación en el lugar de tu evento`
                  : totalCasualPlates === 0
                    ? `Menos de ${onsiteThreshold} platos: recoger en casa en bandejas · Desde ${onsiteThreshold} platos: preparación en tu evento`
                    : `Llevas ${totalCasualPlates} platos (Modalidad: Recoger en bandejas en casa)`}
              </p>
              <p className="text-xs text-[#A69F92] mt-0.5">
                {modality.canPrepareOnsite
                  ? 'Nota: La preparación en sitio incluye un costo adicional por movilización según la ubicación del evento.'
                  : `Agrega ${modality.platesRemainingForOnsite} plato(s) más si deseas habilitar preparación en el lugar del evento.`}
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#D4AF37] tabular-nums shrink-0 self-start sm:self-center">
            {totalCasualPlates} / {onsiteThreshold} platos
          </span>
        </div>

        <div className="h-2 rounded-full bg-black/40 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              modality.canPrepareOnsite ? 'bg-[#D4AF37]' : 'bg-emerald-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Secciones: Taqueadas y Pupusas */}
      {(['Taqueadas', 'Pupusas'] as const).map((group) => (
        <div key={group} className="space-y-3">
          <h3 className="font-serif text-xl font-semibold border-b border-[#D4AF37]/25 pb-2 flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#D4AF37]" />
            {group === 'Taqueadas'
              ? 'Taqueadas (Doble Tortilla + Barra Completa de Salsas)'
              : 'Pupusas Mixtas (Chicharrón y Quesillo)'}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {liveCasualPlates.filter((p) => p.subGroup === group).map((plate) => {
              const qty = getQty(plate.sku);
              const isExpanded = expandedSku === plate.sku;
              const added = justAddedSku === plate.sku;
              const chosenMeats = meatChoices[plate.sku] ?? [];

              return (
                <div
                  key={plate.sku}
                  className="rounded-2xl border border-white/10 bg-[#1E1C19] hover:border-[#D4AF37]/45 p-5 flex flex-col justify-between transition"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="font-serif text-lg font-semibold leading-snug">{plate.name}</h4>
                      <span className="text-xl font-bold text-[#D4AF37] tabular-nums shrink-0">
                        {formatLempiras(plate.price)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#A69F92] mt-1.5 leading-relaxed">
                      {plate.description}
                    </p>

                    {/* Selector de carnes para Platos #2 y #3 */}
                    {plate.meatChoiceCount && (
                      <div className="mt-4 pt-3 border-t border-white/10 space-y-2">
                        <p className="text-xs font-semibold text-[#D4AF37]">
                          Elige la carne de tus {plate.meatChoiceCount} tacos:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {Array.from({ length: plate.meatChoiceCount }).map((_, idx) => (
                            <label key={idx} className="block">
                              <span className="text-[11px] text-[#A69F92] block mb-1">
                                Taco #{idx + 1}
                              </span>
                              <select
                                value={chosenMeats[idx] ?? TACO_MEAT_CHOICES[0]}
                                onChange={(e) => handleSetMeatAt(plate.sku, idx, e.target.value)}
                                className="w-full rounded-lg bg-[#141311] border border-white/15 px-2.5 py-2 text-xs text-[#F7F5F0] focus:border-[#D4AF37] focus:outline-none"
                              >
                                {TACO_MEAT_CHOICES.map((meat) => (
                                  <option key={meat} value={meat}>
                                    {meat}
                                  </option>
                                ))}
                              </select>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Acordeón "Ver todo lo que incluye" */}
                    <button
                      type="button"
                      onClick={() => setExpandedSku(isExpanded ? null : plate.sku)}
                      className="mt-3 inline-flex items-center gap-1 text-xs text-[#D4AF37] hover:underline cursor-pointer"
                    >
                      {isExpanded ? 'Ocultar detalle' : 'Ver todo lo que incluye'}
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {isExpanded && (
                      <ul className="mt-2.5 space-y-1 text-xs text-[#F7F5F0]/80 bg-[#141311]/80 rounded-xl p-3 border border-white/5">
                        {plate.includes?.map((inc) => (
                          <li key={inc} className="flex items-start gap-2">
                            <span className="text-[#D4AF37]">•</span>
                            <span>{inc}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Selector rápido de cantidad + Agregar */}
                  <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-1.5">
                      {[1, 5, 10, 25].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setQuantities((q) => ({ ...q, [plate.sku]: preset }))}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums border cursor-pointer ${
                            qty === preset
                              ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#D4AF37]'
                              : 'border-white/10 bg-[#141311] text-[#A69F92]'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        value={qty}
                        onChange={(e) =>
                          setQuantities((q) => ({
                            ...q,
                            [plate.sku]: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                        aria-label="Cantidad de platos"
                        className="w-14 rounded-lg bg-[#141311] border border-white/15 px-2 py-1.5 text-center text-xs font-bold tabular-nums focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddPlate(plate)}
                      className={`rounded-xl font-bold px-4 py-2.5 text-xs sm:text-sm inline-flex items-center gap-1.5 transition cursor-pointer ${
                        added
                          ? 'bg-emerald-500 text-[#141311]'
                          : 'bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311]'
                      }`}
                    >
                      {added ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      {added ? '¡Agregado!' : `Agregar (${formatLempiras(plate.price * qty)})`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {showBoquitasUpsell && <BoquitasUpsellBanner minUnits={boquitasMin} />}
    </div>
  );
}
