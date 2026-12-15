import { useState } from 'react';
import { X, Check, Sparkles, Plus, Minus } from 'lucide-react';
import { CHRISTMAS_SIDE_OPTIONS, type CatalogProductItem } from '@/data/fullCatalogData';
import { calculateComboPricing, formatLempiras } from '@/lib/pricing';
import type { ComboOption } from '@/types/domain';

interface ComboConfiguratorModalProps {
  combo: CatalogProductItem;
  onClose: () => void;
  onConfirm: (payload: {
    combo: CatalogProductItem;
    quantity: number;
    selectedProteins: Array<{ key: string; name: string; count: number }>;
    selectedSides: ComboOption[];
    unitSurcharge: number;
    unitFinalPrice: number;
  }) => void;
}

export function ComboConfiguratorModal({
  combo,
  onClose,
  onConfirm,
}: ComboConfiguratorModalProps) {
  const pax = combo.servingsPax ?? 5;
  const multiplier = pax / 5;

  const [quantity, setQuantity] = useState(1);
  const [arroz, setArroz] = useState<ComboOption>(CHRISTMAS_SIDE_OPTIONS.arroz[0]);
  const [ensalada, setEnsalada] = useState<ComboOption>(CHRISTMAS_SIDE_OPTIONS.ensalada_fresca[0]);
  const [papaVeg, setPapaVeg] = useState<ComboOption>(CHRISTMAS_SIDE_OPTIONS.papa_vegetal[0]);

  // Estado para proteínas elegibles (El Buen Gusto: 1 bandeja; Banquete 15 / Fiesta 20: 2 bandejas mezclables)
  const [proteinCounts, setProteinCounts] = useState<Record<string, number>>(() => {
    if (!combo.proteinConfig) return {};
    const first = combo.proteinConfig.options[0];
    return { [first.key]: combo.proteinConfig.requiredCount };
  });

  const selectedSides = [arroz, ensalada, papaVeg];
  const pricing = calculateComboPricing({
    basePrice: combo.price,
    servingsPax: pax,
    selectedOptions: selectedSides,
    quantity,
  });

  const requiredProteins = combo.proteinConfig?.requiredCount ?? 0;
  const currentProteinTotal = Object.values(proteinCounts).reduce((s, n) => s + n, 0);
  const proteinsValid = !combo.proteinConfig || currentProteinTotal === requiredProteins;

  const handleSelectSingleProtein = (key: string) => {
    setProteinCounts({ [key]: 1 });
  };

  const handleMixProteinPreset = (preset: Record<string, number>) => {
    setProteinCounts(preset);
  };

  const handleConfirm = () => {
    if (!proteinsValid) return;
    const selectedProteins = (combo.proteinConfig?.options ?? [])
      .map((opt) => ({ key: opt.key, name: opt.name, count: proteinCounts[opt.key] ?? 0 }))
      .filter((p) => p.count > 0);

    onConfirm({
      combo,
      quantity,
      selectedProteins,
      selectedSides,
      unitSurcharge: pricing.unitSurchargeTotal,
      unitFinalPrice: pricing.unitFinalPrice,
    });
  };

  const renderSideSection = (
    stepNum: number,
    title: string,
    options: ComboOption[],
    selected: ComboOption,
    onSelect: (opt: ComboOption) => void,
  ) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#F7F5F0]">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] text-xs mr-2">
            {stepNum}
          </span>
          {title}
        </h3>
        <span className="text-[11px] text-[#A69F92]">Elige 1</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {options.map((opt) => {
          const isSelected = selected.optionKey === opt.optionKey;
          const exactExtra = opt.isPremium ? opt.surchargePer5Pax * multiplier : 0;
          return (
            <button
              key={opt.optionKey}
              type="button"
              onClick={() => onSelect(opt)}
              className={`text-left rounded-xl border px-3.5 py-3 transition cursor-pointer flex items-start justify-between gap-2 ${
                isSelected
                  ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F7F5F0]'
                  : 'border-white/10 bg-[#141311] text-[#F7F5F0]/80 hover:border-white/25'
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium leading-snug">{opt.name}</p>
                {opt.isPremium ? (
                  <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full tabular-nums">
                    <Sparkles className="w-3 h-3" />+{formatLempiras(exactExtra)} Premium
                  </span>
                ) : (
                  <span className="inline-block mt-1 text-[11px] text-emerald-400/90">Incluido</span>
                )}
              </div>
              <span
                className={`w-5 h-5 rounded-full border shrink-0 flex items-center justify-center mt-0.5 ${
                  isSelected
                    ? 'bg-[#D4AF37] border-[#D4AF37] text-[#141311]'
                    : 'border-white/25'
                }`}
              >
                {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const stepOffset = combo.proteinConfig ? 1 : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/30 bg-[#1E1C19] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-start justify-between gap-4 bg-[#141311]/60">
          <div>
            <span className="text-[11px] uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
              Personaliza tu Combo · {pax} personas
            </span>
            <h2 className="font-serif text-xl font-semibold mt-0.5">{combo.name}</h2>
            <p className="text-xs text-[#A69F92] mt-1">
              Base {formatLempiras(combo.price)} · Recargo Premium: +L. {50 * multiplier} por guarnición Premium
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-[#A69F92] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body scrollable */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Paso opcional: Selección de Bandejas de Carne */}
          {combo.proteinConfig && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#F7F5F0]">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] text-xs mr-2">
                    1
                  </span>
                  {combo.proteinConfig.requiredCount === 1
                    ? 'Elige tu Bandeja de Carne (5 lbs)'
                    : 'Elige tus 2 Bandejas de Carne (10 lbs en total · Mezcla permitida)'}
                </h3>
              </div>

              {combo.proteinConfig.requiredCount === 1 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {combo.proteinConfig.options.map((opt) => {
                    const active = (proteinCounts[opt.key] ?? 0) === 1;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleSelectSingleProtein(opt.key)}
                        className={`rounded-xl border px-4 py-3 text-left text-sm font-medium flex items-center justify-between cursor-pointer ${
                          active
                            ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F7F5F0]'
                            : 'border-white/10 bg-[#141311] text-[#F7F5F0]/80'
                        }`}
                      >
                        <span>{opt.name}</span>
                        {active && <Check className="w-4 h-4 text-[#D4AF37]" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      label: '2 Bandejas de Pierna',
                      preset: { pierna_horneada: 2, costilla_tradicional: 0 },
                    },
                    {
                      label: '1 Pierna + 1 Costilla',
                      preset: { pierna_horneada: 1, costilla_tradicional: 1 },
                    },
                    {
                      label: '2 Bandejas de Costilla',
                      preset: { pierna_horneada: 0, costilla_tradicional: 2 },
                    },
                  ].map((mix) => {
                    const isActive =
                      (proteinCounts.pierna_horneada ?? 0) === mix.preset.pierna_horneada &&
                      (proteinCounts.costilla_tradicional ?? 0) === mix.preset.costilla_tradicional;
                    return (
                      <button
                        key={mix.label}
                        type="button"
                        onClick={() => handleMixProteinPreset(mix.preset)}
                        className={`rounded-xl border px-3.5 py-3 text-left text-xs sm:text-sm font-medium flex items-center justify-between cursor-pointer ${
                          isActive
                            ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F7F5F0]'
                            : 'border-white/10 bg-[#141311] text-[#F7F5F0]/80'
                        }`}
                      >
                        <span>{mix.label}</span>
                        {isActive && <Check className="w-4 h-4 text-[#D4AF37] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {renderSideSection(1 + stepOffset, 'Elige tu Arroz', CHRISTMAS_SIDE_OPTIONS.arroz, arroz, setArroz)}
          {renderSideSection(
            2 + stepOffset,
            'Elige tu Ensalada Fresca',
            CHRISTMAS_SIDE_OPTIONS.ensalada_fresca,
            ensalada,
            setEnsalada,
          )}
          {renderSideSection(
            3 + stepOffset,
            'Elige tu Ensalada de Papa, Puré o Vegetales',
            CHRISTMAS_SIDE_OPTIONS.papa_vegetal,
            papaVeg,
            setPapaVeg,
          )}
        </div>

        {/* Sticky Footer CTA */}
        <div className="px-5 py-4 border-t border-white/10 bg-[#141311] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center justify-between sm:justify-start gap-4">
            <div className="inline-flex items-center rounded-xl border border-white/15 bg-[#1E1C19]">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-2.5 text-[#A69F92] hover:text-white cursor-pointer"
                aria-label="Restar combo"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-3 text-sm font-bold tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                className="p-2.5 text-[#A69F92] hover:text-white cursor-pointer"
                aria-label="Sumar combo"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="text-right sm:text-left">
              <p className="text-[11px] text-[#A69F92]">
                {pricing.unitSurchargeTotal > 0
                  ? `Incluye +${formatLempiras(pricing.unitSurchargeTotal)} Premium c/u`
                  : 'Sin recargos adicionales'}
              </p>
              <p className="text-lg font-bold text-[#D4AF37] tabular-nums">
                {formatLempiras(pricing.lineTotal)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={!proteinsValid}
            className="rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] disabled:opacity-50 text-[#141311] font-bold px-6 py-3.5 text-sm transition cursor-pointer"
          >
            Agregar Combo al Pedido
          </button>
        </div>
      </div>
    </div>
  );
}
