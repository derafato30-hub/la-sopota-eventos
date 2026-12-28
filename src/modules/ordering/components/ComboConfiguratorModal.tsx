import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Check, Sparkles, Plus, Minus } from 'lucide-react';
import { CHRISTMAS_SIDE_OPTIONS, type CatalogProductItem } from '@/data/fullCatalogData';
import { useDynamicCatalogStore } from '@/lib/dynamicCatalogStore';
import { calculateComboPricing, formatLempiras } from '@/lib/pricing';
import type { ComboOption } from '@/types/domain';

interface ComboConfiguratorModalProps {
  combo: CatalogProductItem;
  initialQuantity?: number;
  initialProteins?: Array<{ key: string; count: number }>;
  initialSides?: Array<{ optionKey: string }>;
  confirmLabel?: string;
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
  initialQuantity,
  initialProteins,
  initialSides,
  confirmLabel,
  onClose,
  onConfirm,
}: ComboConfiguratorModalProps) {
  const pax = combo.servingsPax ?? 5;
  const multiplier = pax / 5;

  const navRule = useDynamicCatalogStore((s) => s.rulesByMenu['navidad-2026']);
  const sidesMode = navRule?.comboSidesMode ?? 'flexible_total';
  const sidesLimit = navRule?.comboSidesLimit ?? 3;

  const [quantity, setQuantity] = useState(Math.max(1, initialQuantity ?? 1));
  const [arroz, setArroz] = useState<ComboOption>(
    () =>
      CHRISTMAS_SIDE_OPTIONS.arroz.find((o) =>
        initialSides?.some((s) => s.optionKey === o.optionKey),
      ) ?? CHRISTMAS_SIDE_OPTIONS.arroz[0],
  );
  const [ensalada, setEnsalada] = useState<ComboOption>(
    () =>
      CHRISTMAS_SIDE_OPTIONS.ensalada_fresca.find((o) =>
        initialSides?.some((s) => s.optionKey === o.optionKey),
      ) ?? CHRISTMAS_SIDE_OPTIONS.ensalada_fresca[0],
  );
  const [papaVeg, setPapaVeg] = useState<ComboOption>(
    () =>
      CHRISTMAS_SIDE_OPTIONS.papa_vegetal.find((o) =>
        initialSides?.some((s) => s.optionKey === o.optionKey),
      ) ?? CHRISTMAS_SIDE_OPTIONS.papa_vegetal[0],
  );

  const allSideOptions = useMemo(
    () => [
      ...CHRISTMAS_SIDE_OPTIONS.arroz,
      ...CHRISTMAS_SIDE_OPTIONS.ensalada_fresca,
      ...CHRISTMAS_SIDE_OPTIONS.papa_vegetal,
    ],
    [],
  );

  // Modo flexible: permite cualquier combinación (ej. 1 Arroz + 1 Puré + 1 Vegetales, o 2 Purés + 1 Vegetal)
  const [sideCounts, setSideCounts] = useState<Record<string, number>>(() => {
    if (initialSides && initialSides.length > 0) {
      const init: Record<string, number> = {};
      for (const s of initialSides) {
        init[s.optionKey] = (init[s.optionKey] ?? 0) + 1;
      }
      return init;
    }
    const defaults = [
      CHRISTMAS_SIDE_OPTIONS.arroz[0],
      CHRISTMAS_SIDE_OPTIONS.ensalada_fresca[0],
      CHRISTMAS_SIDE_OPTIONS.papa_vegetal[0],
    ];
    const init: Record<string, number> = {};
    for (let i = 0; i < Math.min(sidesLimit, defaults.length); i++) {
      init[defaults[i].optionKey] = 1;
    }
    return init;
  });

  // Estado para proteínas elegibles (El Buen Gusto: 1 bandeja; Banquete 15 / Fiesta 20: 2 bandejas mezclables)
  const [proteinCounts, setProteinCounts] = useState<Record<string, number>>(() => {
    if (!combo.proteinConfig) return {};
    if (initialProteins && initialProteins.length > 0) {
      const init: Record<string, number> = {};
      for (const p of initialProteins) {
        init[p.key] = p.count;
      }
      return init;
    }
    const first = combo.proteinConfig.options[0];
    return { [first.key]: combo.proteinConfig.requiredCount };
  });

  const selectedSides = useMemo<ComboOption[]>(() => {
    if (sidesMode === 'strict_by_group') {
      return [arroz, ensalada, papaVeg];
    }
    const list: ComboOption[] = [];
    for (const opt of allSideOptions) {
      const count = sideCounts[opt.optionKey] ?? 0;
      for (let i = 0; i < count; i++) {
        list.push(opt);
      }
    }
    return list;
  }, [sidesMode, arroz, ensalada, papaVeg, allSideOptions, sideCounts]);

  const totalFlexibleSides = selectedSides.length;
  const sidesValid = sidesMode === 'strict_by_group' || totalFlexibleSides === sidesLimit;

  const adjustSideCount = (optionKey: string, delta: number) => {
    setSideCounts((prev) => {
      const currentTotal = Object.values(prev).reduce((s, n) => s + n, 0);
      const currentVal = prev[optionKey] ?? 0;
      if (delta > 0 && currentTotal >= sidesLimit) return prev;
      const nextVal = Math.max(0, currentVal + delta);
      if (nextVal === 0) {
        const copy = { ...prev };
        delete copy[optionKey];
        return copy;
      }
      return { ...prev, [optionKey]: nextVal };
    });
  };

  const pricing = calculateComboPricing({
    basePrice: combo.price,
    servingsPax: pax,
    selectedOptions: selectedSides,
    quantity,
  });

  const proteinSurcharge = (combo.proteinConfig?.options ?? []).reduce(
    (sum, opt) => sum + (opt.surcharge ?? 0) * (proteinCounts[opt.key] ?? 0),
    0,
  );
  const totalUnitSurcharge = pricing.unitSurchargeTotal + proteinSurcharge;
  const totalUnitFinalPrice = pricing.unitFinalPrice + proteinSurcharge;
  const totalLineAmount = totalUnitFinalPrice * quantity;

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
    if (!proteinsValid || !sidesValid) return;
    const selectedProteins = (combo.proteinConfig?.options ?? [])
      .map((opt) => ({
        key: opt.key,
        name: opt.surcharge ? `${opt.name} (+${formatLempiras(opt.surcharge)})` : opt.name,
        count: proteinCounts[opt.key] ?? 0,
      }))
      .filter((p) => p.count > 0);

    onConfirm({
      combo,
      quantity,
      selectedProteins,
      selectedSides,
      unitSurcharge: totalUnitSurcharge,
      unitFinalPrice: totalUnitFinalPrice,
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

  const renderFlexibleGroup = (title: string, options: ComboOption[]) => (
    <div className="space-y-2">
      <h4 className="text-xs uppercase tracking-[0.18em] text-[#D4AF37] font-semibold">
        {title}
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {options.map((opt) => {
          const count = sideCounts[opt.optionKey] ?? 0;
          const exactExtra = opt.isPremium ? opt.surchargePer5Pax * multiplier : 0;
          const canAdd = totalFlexibleSides < sidesLimit;
          return (
            <div
              key={opt.optionKey}
              className={`rounded-xl border px-3.5 py-2.5 transition flex items-center justify-between gap-2 ${
                count > 0
                  ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F7F5F0]'
                  : 'border-white/10 bg-[#141311] text-[#F7F5F0]/80'
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium leading-snug">{opt.name}</p>
                {opt.isPremium ? (
                  <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full tabular-nums">
                    <Sparkles className="w-3 h-3" />+{formatLempiras(exactExtra)} Premium
                  </span>
                ) : (
                  <span className="inline-block mt-0.5 text-[11px] text-emerald-400/90">Incluido</span>
                )}
              </div>
              <div className="inline-flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => adjustSideCount(opt.optionKey, -1)}
                  disabled={count === 0}
                  className="w-7 h-7 rounded-lg border border-white/15 bg-[#1E1C19] flex items-center justify-center text-[#A69F92] hover:text-white disabled:opacity-30 cursor-pointer"
                  aria-label={`Quitar ${opt.name}`}
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-5 text-center text-xs font-bold tabular-nums">{count}</span>
                <button
                  type="button"
                  onClick={() => adjustSideCount(opt.optionKey, 1)}
                  disabled={!canAdd}
                  className="w-7 h-7 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37] hover:bg-[#D4AF37]/25 disabled:opacity-30 cursor-pointer"
                  aria-label={`Agregar ${opt.name}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const stepOffset = combo.proteinConfig ? 1 : 0;

  const modalNode = (
    <div className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl max-h-[92dvh] rounded-t-[2rem] sm:rounded-[2rem] border border-[#D4AF37]/35 bg-[#181613]/95 backdrop-blur-2xl flex flex-col overflow-hidden shadow-2xl oneui-enter">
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
                    ? combo.sku === 'NAV-CMB5-NOCHEBUENA'
                      ? 'Elige tu Pollo (4 a 6 lbs)'
                      : 'Elige tu Bandeja de Carne (5 lbs)'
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
                        className={`rounded-xl border px-4 py-3 text-left text-sm font-medium flex items-center justify-between gap-2 cursor-pointer ${
                          active
                            ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F7F5F0]'
                            : 'border-white/10 bg-[#141311] text-[#F7F5F0]/80'
                        }`}
                      >
                        <div>
                          <span className="block">{opt.name}</span>
                          {opt.surcharge ? (
                            <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full tabular-nums">
                              <Sparkles className="w-3 h-3" />+{formatLempiras(opt.surcharge)} extra
                            </span>
                          ) : (
                            <span className="inline-block mt-1 text-[11px] text-emerald-400/90">Incluido</span>
                          )}
                        </div>
                        {active && <Check className="w-4 h-4 text-[#D4AF37] shrink-0" />}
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

          {sidesMode === 'strict_by_group' ? (
            <>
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
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3.5 py-2.5">
                <div>
                  <h3 className="text-sm font-semibold text-[#F7F5F0]">
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] text-xs mr-2">
                      {1 + stepOffset}
                    </span>
                    Elige tus {sidesLimit} Guarniciones (combinación libre)
                  </h3>
                  <p className="text-[11px] text-[#A69F92] mt-0.5">
                    Usa + y − para combinar como prefieras (ej. Arroz + Puré + Vegetales).
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full tabular-nums ${
                      sidesValid
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {totalFlexibleSides} / {sidesLimit} elegidas
                  </span>
                  {totalFlexibleSides > 0 && (
                    <button
                      type="button"
                      onClick={() => setSideCounts({})}
                      className="text-[11px] text-[#A69F92] hover:text-white underline cursor-pointer"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </div>

              {renderFlexibleGroup('Arroces', CHRISTMAS_SIDE_OPTIONS.arroz)}
              {renderFlexibleGroup('Ensaladas Frescas', CHRISTMAS_SIDE_OPTIONS.ensalada_fresca)}
              {renderFlexibleGroup('Papas, Purés y Vegetales', CHRISTMAS_SIDE_OPTIONS.papa_vegetal)}
            </div>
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
                {totalUnitSurcharge > 0
                  ? `Incluye +${formatLempiras(totalUnitSurcharge)} adicional c/u`
                  : 'Sin recargos adicionales'}
              </p>
              <p className="text-lg font-bold text-[#D4AF37] tabular-nums">
                {formatLempiras(totalLineAmount)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={!proteinsValid || !sidesValid}
            className="rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] disabled:opacity-50 text-[#141311] font-bold px-6 py-3.5 text-sm transition cursor-pointer"
          >
            {sidesValid
              ? (confirmLabel ?? 'Agregar Combo al Pedido')
              : `Elige ${sidesLimit - totalFlexibleSides} guarnición(es) más`}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
