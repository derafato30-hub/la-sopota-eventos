import { useState } from 'react';
import { Plus, SlidersHorizontal, Sparkles, Check } from 'lucide-react';
import {
  ARMA_TU_CENA_EXTRAS,
  ARMA_TU_CENA_MEATS,
  ARMA_TU_CENA_SIDES,
  CHRISTMAS_COMBOS,
  CHRISTMAS_PERSONAL_TRAYS,
  type CatalogProductItem,
} from '@/data/fullCatalogData';
import { formatLempiras } from '@/lib/pricing';
import { useOverlayCatalogItems } from '@/lib/useLiveCatalog';
import { useDynamicCatalogStore } from '@/lib/dynamicCatalogStore';
import { useCartStore } from '../store/cartStore';
import { ComboConfiguratorModal } from './ComboConfiguratorModal';
import { BoquitasUpsellBanner } from './BoquitasSelector';

type ChristmasSubTab = 'combos' | 'personales' | 'arma';

export function ChristmasMenuView() {
  const [subTab, setSubTab] = useState<ChristmasSubTab>('combos');
  const [configuringCombo, setConfiguringCombo] = useState<CatalogProductItem | null>(null);
  const [selectedSideSize, setSelectedSideSize] = useState<5 | 10 | 15>(5);
  const [justAddedSku, setJustAddedSku] = useState<string | null>(null);

  const addItem = useCartStore((s) => s.addItem);
  const rulesByMenu = useDynamicCatalogStore((s) => s.rulesByMenu);
  const navRules = rulesByMenu['navidad-2026'];
  const liveCombos = useOverlayCatalogItems(CHRISTMAS_COMBOS);
  const livePersonalTrays = useOverlayCatalogItems(CHRISTMAS_PERSONAL_TRAYS);
  const liveMeats = useOverlayCatalogItems(ARMA_TU_CENA_MEATS);
  const liveExtras = useOverlayCatalogItems(ARMA_TU_CENA_EXTRAS);

  const flashAdded = (sku: string) => {
    setJustAddedSku(sku);
    window.setTimeout(() => setJustAddedSku((cur) => (cur === sku ? null : cur)), 1300);
  };

  const combos5 = liveCombos.filter((c) => c.subGroup === 'Para 5 Personas');
  const combosLarge = liveCombos.filter((c) => c.subGroup === 'Para Grupos Grandes');
  const showBoquitasUpsell = rulesByMenu['navidad-2026']?.enableBoquitasUpsell ?? true;
  const boquitasMin = rulesByMenu['boquitas-navidenas']?.minQuantity ?? 25;

  return (
    <div className="space-y-6">
      {/* Sub-navegación limpia */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'combos' as const, label: 'Combos Familiares (5–20 pax)', badge: 'Ahorro' },
          { id: 'personales' as const, label: 'Cenas Personales', badge: 'Desde L. 220' },
          { id: 'arma' as const, label: 'Arma Tu Cena (A la Carta)', badge: 'Extras' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold border transition cursor-pointer inline-flex items-center gap-2 ${
              subTab === t.id
                ? 'bg-[#D4AF37] text-[#141311] border-[#D4AF37]'
                : 'bg-[#1E1C19] text-[#F7F5F0]/80 border-white/10 hover:border-[#D4AF37]/40'
            }`}
          >
            <span>{t.label}</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full ${
                subTab === t.id ? 'bg-[#141311]/20 text-[#141311]' : 'bg-[#D4AF37]/15 text-[#D4AF37]'
              }`}
            >
              {t.badge}
            </span>
          </button>
        ))}
      </div>

      {/* TAB 1: COMBOS FAMILIARES */}
      {subTab === 'combos' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-4 py-3 text-xs sm:text-sm text-[#F7F5F0]/90">
            <strong className="text-[#D4AF37]">Regla de selección:</strong>{' '}
            {(navRules?.comboSidesMode ?? 'flexible_total') === 'flexible_total' ? (
              <>
                Todos los combos incluyen{' '}
                <strong>{navRules?.comboSidesLimit ?? 3} guarniciones combinables a tu gusto</strong>{' '}
                (por ejemplo: 1 Arroz + 1 Puré + 1 Vegetales, o tu combinación favorita) y panecillos.
              </>
            ) : (
              <>
                Todos los combos incluyen{' '}
                <strong>1 Arroz + 1 Ensalada Fresca + 1 Ensalada de Papa, Puré o Vegetales</strong> y panecillos.
              </>
            )}
            <span className="block text-xs text-[#A69F92] mt-0.5">
              *Guarniciones Premium (Arroz Navideño, Ensalada Waldorf o Papas Gratinadas): +L. 50 por cada 5 personas.
            </span>
          </div>

          {[
            { title: 'Combos para 5 Personas', list: combos5 },
            { title: 'Combos para Grupos Grandes (10, 15 y 20 personas)', list: combosLarge },
          ].map((section) => (
            <div key={section.title} className="space-y-3">
              <h3 className="font-serif text-xl font-semibold border-b border-[#D4AF37]/25 pb-2">
                {section.title}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {section.list.map((combo) => {
                  const savings = (combo.compareAtPrice ?? combo.price) - combo.price;
                  return (
                    <div
                      key={combo.sku}
                      className="rounded-2xl border border-white/10 bg-[#1E1C19] hover:border-[#D4AF37]/50 p-5 flex flex-col justify-between transition"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h4 className="font-serif text-lg font-semibold text-[#F7F5F0]">
                              {combo.name}
                            </h4>
                            {savings > 0 && (
                              <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                                <Sparkles className="w-3 h-3" />
                                Ahorras {formatLempiras(savings)}
                              </span>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            {combo.compareAtPrice && (
                              <span className="block text-xs text-[#A69F92] line-through tabular-nums">
                                {formatLempiras(combo.compareAtPrice)}
                              </span>
                            )}
                            <span className="text-xl font-bold text-[#D4AF37] tabular-nums">
                              {formatLempiras(combo.price)}
                            </span>
                          </div>
                        </div>

                        <ul className="mt-3.5 space-y-1.5 text-xs sm:text-sm text-[#F7F5F0]/80">
                          {combo.includes?.map((line) => (
                            <li key={line} className="flex items-start gap-2">
                              <span className="text-[#D4AF37] font-bold">•</span>
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        onClick={() => setConfiguringCombo(combo)}
                        className="mt-5 w-full rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-bold py-3 text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                        Elegir Guarniciones y Agregar
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: CENAS PERSONALES */}
      {subTab === 'personales' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {livePersonalTrays.map((tray) => {
            const added = justAddedSku === tray.sku;
            return (
              <div
                key={tray.sku}
                className="rounded-2xl border border-white/10 bg-[#1E1C19] hover:border-[#D4AF37]/50 p-5 flex flex-col justify-between transition"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-lg font-semibold">{tray.name}</h3>
                    <span className="text-lg font-bold text-[#D4AF37] tabular-nums shrink-0">
                      {formatLempiras(tray.price)}
                    </span>
                  </div>
                  <p className="text-xs text-[#A69F92] mt-1">{tray.description}</p>
                  <ul className="mt-4 space-y-1.5 text-xs text-[#F7F5F0]/85">
                    {tray.includes?.map((inc) => (
                      <li key={inc} className="flex items-start gap-2">
                        <span className="text-[#D4AF37]">•</span>
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    addItem({
                      sku: tray.sku,
                      menuSlug: 'navidad-2026',
                      eventType: 'seasonal',
                      categoryKind: 'christmas_personal',
                      name: tray.name,
                      subtitle: 'Bandeja Individual',
                      details: ['Guarniciones estándar de la casa'],
                      quantity: 1,
                      unitPrice: tray.price,
                      servingsPax: 1,
                    });
                    flashAdded(tray.sku);
                  }}
                  className={`mt-5 w-full rounded-xl font-bold py-3 text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                    added
                      ? 'bg-emerald-500 text-[#141311]'
                      : 'bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311]'
                  }`}
                >
                  {added ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {added ? '¡Agregada!' : 'Agregar Bandeja'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: ARMA TU CENA */}
      {subTab === 'arma' && (
        <div className="space-y-8">
          {/* Carnes y Aves */}
          <div className="space-y-3">
            <h3 className="font-serif text-xl font-semibold border-b border-[#D4AF37]/25 pb-2">
              Platos Fuertes Individuales
            </h3>
            <p className="text-xs text-[#A69F92]">
              Las bandejas de cerdo de 5 libras rinden para 4 a 6 personas.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {liveMeats.map((meat) => {
                const added = justAddedSku === meat.sku;
                return (
                  <div
                    key={meat.sku}
                    className="rounded-xl border border-white/10 bg-[#1E1C19] px-4 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-medium">{meat.name}</p>
                      <p className="text-sm font-bold text-[#D4AF37] tabular-nums mt-0.5">
                        {formatLempiras(meat.price)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        addItem({
                          sku: meat.sku,
                          menuSlug: 'navidad-2026',
                          eventType: 'seasonal',
                          categoryKind: 'christmas_alacarte',
                          name: meat.name,
                          details: ['Arma Tu Cena'],
                          quantity: 1,
                          unitPrice: meat.price,
                          servingsPax: meat.servingsPax,
                        });
                        flashAdded(meat.sku);
                      }}
                      className={`rounded-xl px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer shrink-0 ${
                        added
                          ? 'bg-emerald-500 text-[#141311]'
                          : 'bg-[#D4AF37]/20 hover:bg-[#D4AF37] text-[#D4AF37] hover:text-[#141311]'
                      }`}
                    >
                      {added ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      {added ? 'Listo' : 'Agregar'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Guarniciones con selector de tamaño 5 / 10 / 15 personas */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D4AF37]/25 pb-2">
              <h3 className="font-serif text-xl font-semibold">Guarniciones por Tamaño</h3>
              <div className="inline-flex rounded-xl border border-white/10 bg-[#1E1C19] p-1 self-start">
                {([5, 10, 15] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSideSize(sz)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      selectedSideSize === sz
                        ? 'bg-[#D4AF37] text-[#141311]'
                        : 'text-[#A69F92] hover:text-white'
                    }`}
                  >
                    {sz} personas
                  </button>
                ))}
              </div>
            </div>

            {(['Arroces', 'Ensaladas Frescas', 'Papas y Vegetales'] as const).map((group) => (
              <div key={group} className="space-y-2">
                <h4 className="text-xs uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
                  {group}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ARMA_TU_CENA_SIDES.filter((s) => s.group === group).map((side) => {
                    const price = side.prices[selectedSideSize];
                    const sku = `NAV-G-${side.key.toUpperCase()}-${selectedSideSize}`;
                    const added = justAddedSku === sku;
                    return (
                      <div
                        key={sku}
                        className="rounded-xl border border-white/10 bg-[#1E1C19] px-4 py-3 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-sm font-medium">{side.name}</p>
                          <p className="text-xs text-[#A69F92] tabular-nums">
                            Bandeja {selectedSideSize} personas ·{' '}
                            <strong className="text-[#D4AF37]">{formatLempiras(price)}</strong>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            addItem({
                              sku,
                              menuSlug: 'navidad-2026',
                              eventType: 'seasonal',
                              categoryKind: 'christmas_alacarte',
                              name: `${side.name} (${selectedSideSize} personas)`,
                              details: [`Bandeja ${selectedSideSize} personas`],
                              quantity: 1,
                              unitPrice: price,
                              servingsPax: selectedSideSize,
                            });
                            flashAdded(sku);
                          }}
                          className={`rounded-xl px-3 py-2 text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer shrink-0 ${
                            added
                              ? 'bg-emerald-500 text-[#141311]'
                              : 'bg-[#D4AF37]/20 hover:bg-[#D4AF37] text-[#D4AF37] hover:text-[#141311]'
                          }`}
                        >
                          {added ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                          {added ? 'Listo' : 'Agregar'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Extras */}
          <div className="space-y-3">
            <h3 className="font-serif text-xl font-semibold border-b border-[#D4AF37]/25 pb-2">
              Complementos Extras
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {liveExtras.map((extra) => {
                const added = justAddedSku === extra.sku;
                return (
                  <button
                    key={extra.sku}
                    type="button"
                    onClick={() => {
                      addItem({
                        sku: extra.sku,
                        menuSlug: 'navidad-2026',
                        eventType: 'seasonal',
                        categoryKind: 'christmas_alacarte',
                        name: extra.name,
                        details: ['Complemento extra'],
                        quantity: 1,
                        unitPrice: extra.price,
                      });
                      flashAdded(extra.sku);
                    }}
                    className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                      added
                        ? 'border-emerald-400 bg-emerald-500/15'
                        : 'border-white/10 bg-[#1E1C19] hover:border-[#D4AF37]/50'
                    }`}
                  >
                    <p className="text-sm font-semibold">{extra.name}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-sm font-bold text-[#D4AF37] tabular-nums">
                        {formatLempiras(extra.price)}
                      </span>
                      <span className="text-[11px] text-[#A69F92]">{added ? '✓ Sumado' : '+ Agregar'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Upsell contextual de Boquitas */}
      {showBoquitasUpsell && <BoquitasUpsellBanner minUnits={boquitasMin} />}

      {/* Modal Configurador de Combo */}
      {configuringCombo && (
        <ComboConfiguratorModal
          combo={configuringCombo}
          onClose={() => setConfiguringCombo(null)}
          onConfirm={({
            combo,
            quantity,
            selectedProteins,
            selectedSides,
            unitSurcharge,
          }) => {
            const proteinDetails = selectedProteins.map((p) => `${p.count}x ${p.name}`);
            const sideDetails = selectedSides.map((s) =>
              s.isPremium
                ? `${s.name} (+L. ${(s.surchargePer5Pax * (combo.servingsPax ?? 5)) / 5} Premium)`
                : s.name,
            );
            addItem({
              sku: combo.sku,
              menuSlug: 'navidad-2026',
              eventType: 'seasonal',
              categoryKind: 'christmas_combo',
              name: combo.name,
              subtitle: `Combo ${combo.servingsPax} personas`,
              details: [...proteinDetails, ...sideDetails],
              quantity,
              unitPrice: combo.price,
              surchargePerUnit: unitSurcharge,
              servingsPax: combo.servingsPax,
              meta: { selectedProteins, selectedSides },
            });
            setConfiguringCombo(null);
          }}
        />
      )}
    </div>
  );
}
