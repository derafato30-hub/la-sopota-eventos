import { useState } from 'react';
import { Check, Users, Plus, Minus, Info, Sparkles } from 'lucide-react';
import {
  CORPORATE_COMPLEMENTS,
  CORPORATE_LOGISTICS,
  CORPORATE_PROTEINS,
  CORPORATE_SIDES,
} from '@/data/fullCatalogData';
import { calculateCorporateEventPricing, formatLempiras } from '@/lib/pricing';
import { useOverlayCatalogItems } from '@/lib/useLiveCatalog';
import { useDynamicCatalogStore } from '@/lib/dynamicCatalogStore';
import { useCartStore } from '../store/cartStore';
import { BoquitasUpsellBanner } from './BoquitasSelector';

export function CorporateBuilderView({ minGuests = 15 }: { minGuests?: number }) {
  const [guestCount, setGuestCount] = useState(20);
  const [proteinSku, setProteinSku] = useState(CORPORATE_PROTEINS[0].sku);
  const [chickenSalsa, setChickenSalsa] = useState('Crema de Quesos con Espinaca');
  const [selectedSideSkus, setSelectedSideSkus] = useState<string[]>([
    CORPORATE_SIDES[0].sku,
    CORPORATE_SIDES[1].sku,
  ]);
  const [selectedComplementSkus, setSelectedComplementSkus] = useState<string[]>([]);
  const [selectedLogisticsSkus, setSelectedLogisticsSkus] = useState<string[]>(['CORP-LOG-MESERO']);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const addItem = useCartStore((s) => s.addItem);
  const liveProteins = useOverlayCatalogItems(CORPORATE_PROTEINS);
  const rulesByMenu = useDynamicCatalogStore((s) => s.rulesByMenu);
  const showBoquitasUpsell = rulesByMenu.corporativos?.enableBoquitasUpsell ?? true;
  const boquitasMin = rulesByMenu['boquitas-navidenas']?.minQuantity ?? 25;

  const protein = liveProteins.find((p) => p.sku === proteinSku) ?? liveProteins[0] ?? CORPORATE_PROTEINS[0];
  const complements = CORPORATE_COMPLEMENTS.filter((c) => selectedComplementSkus.includes(c.sku));
  const logistics = CORPORATE_LOGISTICS.filter((l) => selectedLogisticsSkus.includes(l.sku));

  const pricing = calculateCorporateEventPricing({
    guestCount,
    minGuests,
    proteinPricePerGuest: protein.price,
    complementsPerGuest: complements.map((c) => ({ name: c.name, pricePerGuest: c.pricePerGuest })),
    logisticsPerEvent: logistics.map((l) => ({ name: l.name, price: l.price })),
  });

  const toggleSide = (sku: string) => {
    setSelectedSideSkus((prev) => {
      if (prev.includes(sku)) return prev.filter((s) => s !== sku);
      if (prev.length >= 2) return [prev[1], sku];
      return [...prev, sku];
    });
  };

  const toggleItem = (sku: string, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter((prev) => (prev.includes(sku) ? prev.filter((x) => x !== sku) : [...prev, sku]));
  };

  const canAdd = pricing.isValidMinimum && selectedSideSkus.length === 2;

  const handleAddCorporatePackage = () => {
    if (!canAdd) return;
    const sideNames = CORPORATE_SIDES.filter((s) => selectedSideSkus.includes(s.sku)).map((s) => s.name);
    const proteinLabel =
      protein.sku === 'CORP-PROT-POLLO' ? `${protein.name} (${chickenSalsa})` : protein.name;

    const details = [
      `${guestCount} invitados · Montaje en vajilla de loza blanca`,
      `Proteína: ${proteinLabel} (${formatLempiras(protein.price)}/p.p.)`,
      `Guarniciones: ${sideNames.join(' + ')}`,
      ...complements.map((c) => `Complemento: ${c.name} (+${formatLempiras(c.pricePerGuest)}/p.p.)`),
      ...logistics.map((l) =>
        l.isQuotedAside ? `${l.name} (a cotizar)` : `${l.name} (${formatLempiras(l.price)})`,
      ),
    ];

    addItem({
      sku: `CORP-EVENTO-${guestCount}PAX`,
      menuSlug: 'corporativos',
      eventType: 'corporate',
      categoryKind: 'corporate_package',
      name: `Evento Corporativo — ${protein.name} (${guestCount} invitados)`,
      subtitle: `${formatLempiras(pricing.perGuestTotal)} / invitado`,
      details,
      quantity: 1,
      unitPrice: pricing.subtotal,
      servingsPax: guestCount,
      meta: {
        guestCount,
        proteinSku,
        chickenSalsa,
        selectedSideSkus,
        selectedComplementSkus,
        selectedLogisticsSkus,
      },
    });

    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 2000);
  };

  return (
    <div className="space-y-7">
      {/* Banner Introductorio */}
      <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#1E1C19] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            La Sopota Banquetes y Reuniones
          </span>
          <h2 className="font-serif text-2xl font-semibold mt-1">Arma Tu Evento Corporativo</h2>
          <p className="text-xs sm:text-sm text-[#A69F92] mt-1">
            Incluye proteína principal, 2 guarniciones de alta gama y montaje en vajilla de loza blanca (mínimo {minGuests} invitados).
          </p>
        </div>
        <div className="rounded-xl bg-[#141311] border border-[#D4AF37]/30 px-4 py-3 text-right shrink-0">
          <p className="text-[11px] text-[#A69F92]">Estimado por invitado</p>
          <p className="text-lg font-bold text-[#D4AF37] tabular-nums">
            {formatLempiras(pricing.perGuestTotal)} <span className="text-xs font-normal">/ p.p.</span>
          </p>
        </div>
      </div>

      {/* PASO 1: Invitados */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-[#141311] text-xs font-bold inline-flex items-center justify-center">
            1
          </span>
          ¿Cuántos invitados asistirán? (Mínimo {minGuests})
        </h3>
        <div className="rounded-2xl border border-white/10 bg-[#1E1C19] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {[15, 20, 30, 45, 60, 100].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setGuestCount(preset)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold tabular-nums border transition cursor-pointer ${
                  guestCount === preset
                    ? 'bg-[#D4AF37] text-[#141311] border-[#D4AF37]'
                    : 'bg-[#141311] text-[#F7F5F0]/80 border-white/10 hover:border-[#D4AF37]/40'
                }`}
              >
                {preset} pers.
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setGuestCount((g) => Math.max(minGuests, g - 1))}
              className="w-10 h-10 rounded-xl border border-white/15 bg-[#141311] flex items-center justify-center hover:border-[#D4AF37] cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#141311] px-4 h-10">
              <Users className="w-4 h-4 text-[#D4AF37]" />
              <input
                type="number"
                min={minGuests}
                value={guestCount}
                onChange={(e) => setGuestCount(Math.max(1, Number(e.target.value) || minGuests))}
                className="w-14 bg-transparent text-center font-bold tabular-nums focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setGuestCount((g) => g + 1)}
              className="w-10 h-10 rounded-xl border border-white/15 bg-[#141311] flex items-center justify-center hover:border-[#D4AF37] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
        {!pricing.isValidMinimum && (
          <p className="text-xs text-amber-300">
            El mínimo para menú corporativo es de {minGuests} invitados (te faltan {pricing.missingGuests}).
          </p>
        )}
      </section>

      {/* PASO 2: Proteína */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-[#141311] text-xs font-bold inline-flex items-center justify-center">
            2
          </span>
          Elige la Proteína Principal para el Grupo
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {liveProteins.map((p) => {
            const active = p.sku === proteinSku;
            return (
              <div
                key={p.sku}
                onClick={() => setProteinSku(p.sku)}
                className={`rounded-2xl border p-4 transition cursor-pointer ${
                  active
                    ? 'border-[#D4AF37] bg-[#D4AF37]/12'
                    : 'border-white/10 bg-[#1E1C19] hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-serif text-base font-semibold leading-snug">{p.name}</h4>
                  <span className="text-sm font-bold text-[#D4AF37] tabular-nums shrink-0">
                    {formatLempiras(p.price)}/p.p.
                  </span>
                </div>
                <p className="text-xs text-[#A69F92] mt-2 leading-relaxed">{p.description}</p>

                {active && p.salsaOptions && (
                  <div className="mt-3 pt-3 border-t border-white/10 space-y-1.5">
                    <span className="text-[11px] font-semibold text-[#D4AF37]">Elige la salsa:</span>
                    {p.salsaOptions.map((salsa) => (
                      <button
                        key={salsa}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setChickenSalsa(salsa);
                        }}
                        className={`w-full text-left text-xs px-2.5 py-1.5 rounded-lg border flex items-center justify-between cursor-pointer ${
                          chickenSalsa === salsa
                            ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-white'
                            : 'border-white/10 bg-[#141311] text-[#A69F92]'
                        }`}
                      >
                        <span>{salsa}</span>
                        {chickenSalsa === salsa && <Check className="w-3.5 h-3.5 text-[#D4AF37]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* PASO 3: 2 Guarniciones */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-[#141311] text-xs font-bold inline-flex items-center justify-center">
              3
            </span>
            Elige 2 Guarniciones de Alta Gama (Incluidas)
          </h3>
          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-full ${
              selectedSideSkus.length === 2
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            {selectedSideSkus.length} / 2 elegidas
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {CORPORATE_SIDES.map((side) => {
            const active = selectedSideSkus.includes(side.sku);
            return (
              <button
                key={side.sku}
                type="button"
                onClick={() => toggleSide(side.sku)}
                className={`text-left rounded-xl border p-3.5 transition cursor-pointer flex items-start justify-between gap-2 ${
                  active
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                    : 'border-white/10 bg-[#1E1C19] hover:border-white/25'
                }`}
              >
                <div>
                  <p className="text-sm font-medium">{side.name}</p>
                  <p className="text-xs text-[#A69F92] mt-1">{side.detail}</p>
                </div>
                <span
                  className={`w-5 h-5 rounded-full border shrink-0 flex items-center justify-center mt-0.5 ${
                    active ? 'bg-[#D4AF37] border-[#D4AF37] text-[#141311]' : 'border-white/25'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* PASO 4: Complementos y Logística */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-[#141311] text-xs font-bold inline-flex items-center justify-center">
              4
            </span>
            Complementos Opcionales (Por Invitado)
          </h3>
          <div className="space-y-2.5">
            {CORPORATE_COMPLEMENTS.map((comp) => {
              const active = selectedComplementSkus.includes(comp.sku);
              return (
                <button
                  key={comp.sku}
                  type="button"
                  onClick={() => toggleItem(comp.sku, setSelectedComplementSkus)}
                  className={`w-full text-left rounded-xl border p-3.5 transition cursor-pointer flex items-start justify-between gap-3 ${
                    active
                      ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                      : 'border-white/10 bg-[#1E1C19] hover:border-white/25'
                  }`}
                >
                  <div>
                    <p className="text-sm font-medium">{comp.name}</p>
                    <p className="text-xs text-[#A69F92] mt-0.5">{comp.detail}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-[#D4AF37] tabular-nums block">
                      +{formatLempiras(comp.pricePerGuest)}/p.p.
                    </span>
                    <span className="text-[11px] text-[#A69F92] tabular-nums">
                      ({formatLempiras(comp.pricePerGuest * guestCount)})
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-[#141311] text-xs font-bold inline-flex items-center justify-center">
              5
            </span>
            Servicio en Sitio, Cristalería y Logística
          </h3>
          <div className="space-y-2.5">
            {CORPORATE_LOGISTICS.map((log) => {
              const active = selectedLogisticsSkus.includes(log.sku);
              return (
                <button
                  key={log.sku}
                  type="button"
                  onClick={() => toggleItem(log.sku, setSelectedLogisticsSkus)}
                  className={`w-full text-left rounded-xl border p-3.5 transition cursor-pointer flex items-start justify-between gap-3 ${
                    active
                      ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                      : 'border-white/10 bg-[#1E1C19] hover:border-white/25'
                  }`}
                >
                  <div>
                    <p className="text-sm font-medium">{log.name}</p>
                    <p className="text-xs text-[#A69F92] mt-0.5">{log.detail}</p>
                  </div>
                  <span className="text-xs font-bold text-[#D4AF37] tabular-nums shrink-0">
                    {log.isQuotedAside ? 'A cotizar' : formatLempiras(log.price)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>
              La movilización al lugar del evento conlleva un costo extra según la ubicación. Al enviar
              tu solicitud te entregaremos una <strong>Cotización Formal en PDF</strong> (con opción de ISV 15%).
            </span>
          </div>
        </div>
      </section>

      {/* Resumen y CTA de agregar paquete corporativo */}
      <div className="rounded-2xl border border-[#D4AF37]/40 bg-[#1E1C19] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#A69F92]">
            Estimado base para <strong className="text-white">{guestCount} invitados</strong> (
            {formatLempiras(pricing.perGuestTotal)}/p.p. + logística seleccionada)
          </p>
          <p className="text-2xl font-bold text-[#D4AF37] tabular-nums mt-0.5">
            {formatLempiras(pricing.subtotal)}
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddCorporatePackage}
          disabled={!canAdd}
          className={`rounded-xl font-bold px-6 py-3.5 text-sm transition cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 ${
            addedFeedback
              ? 'bg-emerald-500 text-[#141311]'
              : 'bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311]'
          }`}
        >
          {addedFeedback ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {addedFeedback ? '¡Evento Agregado al Pedido!' : 'Agregar Evento Corporativo al Pedido'}
        </button>
      </div>

      {showBoquitasUpsell && <BoquitasUpsellBanner minUnits={boquitasMin} />}
    </div>
  );
}
