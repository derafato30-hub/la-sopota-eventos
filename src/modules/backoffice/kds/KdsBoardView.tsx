import { useMemo, useState } from 'react';
import {
  Search,
  Printer,
  Check,
  Undo2,
  ZoomIn,
  ZoomOut,
  CalendarDays,
} from 'lucide-react';
import { buildKdsTraySummary } from '@/lib/kitchen-batching';
import type { KdsProductionUnit } from '@/types/domain';
import { Can } from '../auth/Can';
import { useOpsStore } from '../store/opsStore';
import {
  printKdsFilteredSheet,
  printOrderComanda,
  type PrintFormat,
} from '../components/ComandaPrintHelper';

const TIME_SLOTS = [
  { id: 'morning', label: 'Mañana (< 12:00)', match: (t: string) => t < '12:00' },
  { id: 'midday', label: 'Mediodía (12:00–14:59)', match: (t: string) => t >= '12:00' && t < '15:00' },
  { id: 'afternoon', label: 'Tarde (15:00–17:59)', match: (t: string) => t >= '15:00' && t < '18:00' },
  { id: 'evening', label: 'Noche (18:00+)', match: (t: string) => t >= '18:00' },
];

export function KdsBoardView() {
  const { orders, kdsUnits, toggleKdsUnit } = useOpsStore();

  // Fechas disponibles en KDS
  const availableDates = useMemo(
    () => Array.from(new Set(kdsUnits.map((u) => u.eventDate))).sort(),
    [kdsUnits],
  );

  const [selectedDate, setSelectedDate] = useState<string>(() => availableDates[0] ?? 'all');
  const [selectedUnitKey, setSelectedUnitKey] = useState<string>('all');
  const [printFormat, setPrintFormat] = useState<PrintFormat>('letter_a4');
  const [largeText, setLargeText] = useState(false);
  const [undoToast, setUndoToast] = useState<{ unitId: string; label: string } | null>(null);

  // Unidades del día seleccionado
  const dayUnits = useMemo(() => {
    if (selectedDate === 'all') return kdsUnits;
    return kdsUnits.filter((u) => u.eventDate === selectedDate);
  }, [kdsUnits, selectedDate]);

  // Resumen inferior: exacto por bandeja/plato (sin sumar totales confusos en personas)
  const traySummaryCards = useMemo(() => buildKdsTraySummary(dayUnits), [dayUnits]);

  // Unidades visibles según el desplegable de plato/bandeja
  const visibleUnits = useMemo(() => {
    if (selectedUnitKey === 'all') return dayUnits;
    return dayUnits.filter((u) => u.unitKey === selectedUnitKey);
  }, [dayUnits, selectedUnitKey]);

  const totalFiltered = visibleUnits.length;
  const servedCount = visibleUnits.filter((u) => u.isServed).length;
  const pendingCount = totalFiltered - servedCount;

  const activeFilterLabel =
    selectedUnitKey === 'all'
      ? 'Todos los Pedidos'
      : (traySummaryCards.find((c) => c.unitKey === selectedUnitKey)?.unitLabel ?? selectedUnitKey);

  const handleToggleUnit = (unit: KdsProductionUnit) => {
    const res = toggleKdsUnit(unit.id);
    if (!res) return;
    setUndoToast({ unitId: unit.id, label: res.unitLabel });
    window.setTimeout(() => {
      setUndoToast((cur) => (cur?.unitId === unit.id ? null : cur));
    }, 5000);
  };

  return (
    <div className="space-y-5">
      {/* Barra Superior Estilo Sistema Principal La Sopota */}
      <div className="rounded-2xl border border-white/10 bg-[#1E1C19] p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          {/* Selector de Fecha */}
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#141311] px-3 py-2">
            <CalendarDays className="w-4 h-4 text-[#D4AF37]" />
            <select
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setSelectedUnitKey('all');
              }}
              className="bg-transparent text-xs sm:text-sm font-semibold focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#141311]">
                Todas las fechas ({kdsUnits.length})
              </option>
              {availableDates.map((d) => (
                <option key={d} value={d} className="bg-[#141311]">
                  {d}
                </option>
              ))}
            </select>
          </div>

          {/* Barra Desplegable por Plato / Bandeja Exacta */}
          <div className="relative flex-1 min-w-[260px]">
            <Search className="w-4 h-4 text-[#D4AF37] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedUnitKey}
              onChange={(e) => setSelectedUnitKey(e.target.value)}
              aria-label="Filtrar por plato o bandeja"
              className="w-full rounded-xl border-2 border-[#D4AF37]/60 bg-[#141311] pl-10 pr-4 py-2.5 text-sm font-semibold text-[#F7F5F0] focus:border-[#D4AF37] focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#141311]">
                -- Ver Todos los Pedidos ({dayUnits.length} bandejas) --
              </option>
              {traySummaryCards.map((card) => (
                <option key={card.unitKey} value={card.unitKey} className="bg-[#141311]">
                  {card.unitLabel} — Total: {card.total} ({card.isAllDone ? '¡Listos!' : `Faltan ${card.pending}`})
                </option>
              ))}
            </select>
          </div>

          {/* Imprimir + Escala Visual */}
          <div className="flex items-center gap-1.5">
            <select
              value={printFormat}
              onChange={(e) => setPrintFormat(e.target.value as PrintFormat)}
              className="rounded-xl bg-[#141311] border border-white/15 px-2.5 py-2.5 text-xs"
            >
              <option value="letter_a4">Carta/A4</option>
              <option value="thermal_80mm">80mm</option>
            </select>
            <Can permission="kds:print_comanda">
              <button
                type="button"
                onClick={() =>
                  printKdsFilteredSheet({
                    dateLabel: selectedDate === 'all' ? 'Todas las fechas' : selectedDate,
                    filterLabel: activeFilterLabel,
                    units: visibleUnits,
                    format: printFormat,
                  })
                }
                className="rounded-xl border border-white/15 bg-[#141311] hover:border-[#D4AF37] px-3.5 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#D4AF37]" />
                Imprimir
              </button>
            </Can>
            <button
              type="button"
              onClick={() => setLargeText((v) => !v)}
              title="Aumentar/reducir tamaño de letra para cocina"
              className="rounded-xl border border-white/15 bg-[#141311] hover:border-[#D4AF37] p-2.5 text-[#A69F92] hover:text-white cursor-pointer"
            >
              {largeText ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Contadores en Grande (Esquina Derecha) */}
        <div className="flex items-center justify-end gap-5 pt-2 xl:pt-0 border-t xl:border-t-0 border-white/10">
          <div className="text-center">
            <p className="text-[11px] text-[#A69F92]">Filtro Actual</p>
            <p className="text-2xl font-extrabold text-[#F7F5F0] tabular-nums">{totalFiltered}</p>
          </div>
          <div className="text-center">
            <p className="text-[11px] text-[#A69F92]">Listos</p>
            <p className="text-2xl font-extrabold text-emerald-400 tabular-nums">{servedCount}</p>
          </div>
          <div className="text-center">
            <p className="text-[11px] text-[#A69F92]">Por Servir</p>
            <p className="text-2xl font-extrabold text-amber-400 tabular-nums">{pendingCount}</p>
          </div>
        </div>
      </div>

      {/* Tablero de Columnas por Turno / Bloque Horario */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {TIME_SLOTS.map((slot) => {
          const slotUnits = visibleUnits
            .filter((u) => slot.match(u.eventTime))
            .sort((a, b) => {
              if (a.isServed !== b.isServed) return a.isServed ? 1 : -1;
              return a.eventTime.localeCompare(b.eventTime);
            });
          const slotPending = slotUnits.filter((u) => !u.isServed).length;

          return (
            <div
              key={slot.id}
              className="rounded-2xl border border-white/10 bg-[#1E1C19] flex flex-col overflow-hidden min-h-[280px]"
            >
              {/* Encabezado de columna con badge FALTAN: X */}
              <div className="px-4 py-3 border-b border-white/10 bg-[#141311] flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm">{slot.label}</h3>
                <span
                  className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full tabular-nums ${
                    slotPending === 0
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/25 text-amber-300'
                  }`}
                >
                  FALTAN: {slotPending}
                </span>
              </div>

              {/* Lista de clientes / bandejas (Target táctil XL 1-Toque) */}
              <div className="p-3 space-y-2 flex-1 overflow-y-auto max-h-[460px]">
                {slotUnits.length === 0 ? (
                  <p className="text-center text-xs text-[#A69F92]/60 py-10">N/A</p>
                ) : (
                  slotUnits.map((unit) => {
                    const parentOrder = orders.find((o) => o.id === unit.orderId);
                    return (
                      <div
                        key={unit.id}
                        className={`rounded-xl border transition flex items-stretch gap-2 ${
                          unit.isServed
                            ? 'border-white/5 bg-[#141311]/55 opacity-55'
                            : 'border-amber-500/50 bg-[#141311] shadow-md'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleUnit(unit)}
                          className="flex-1 text-left px-3 py-3 flex items-start gap-3 cursor-pointer min-h-[60px]"
                        >
                          <span
                            className={`w-6 h-6 rounded-md border-2 shrink-0 flex items-center justify-center mt-0.5 transition ${
                              unit.isServed
                                ? 'bg-white/20 border-white/30 text-white'
                                : 'bg-white border-white text-[#141311]'
                            }`}
                          >
                            {unit.isServed && <Check className="w-4 h-4 stroke-[3]" />}
                          </span>

                          <div className="min-w-0">
                            <p
                              className={`font-extrabold uppercase tracking-wide leading-tight truncate ${
                                largeText ? 'text-base' : 'text-xs sm:text-sm'
                              } ${unit.isServed ? 'line-through text-[#A69F92]' : 'text-[#F7F5F0]'}`}
                            >
                              {unit.customerName}
                            </p>
                            <p
                              className={`mt-0.5 leading-snug ${
                                largeText ? 'text-sm' : 'text-xs'
                              } ${unit.isServed ? 'text-[#A69F92]' : 'text-amber-300 font-semibold'}`}
                            >
                              {unit.unitLabel}
                              {unit.trayTotalForItem > 1 && (
                                <span className="ml-1.5 inline-block px-1.5 py-0.2 rounded bg-white/10 text-[10px] text-white tabular-nums">
                                  Bandeja {unit.trayIndex}/{unit.trayTotalForItem}
                                </span>
                              )}
                            </p>
                            <p className="text-[10px] text-[#A69F92] mt-0.5 tabular-nums">
                              #{unit.orderCode} · {unit.eventTime}
                            </p>
                          </div>
                        </button>

                        {parentOrder && (
                          <Can permission="kds:print_comanda">
                            <button
                              type="button"
                              onClick={() => printOrderComanda(parentOrder, printFormat)}
                              title={`Imprimir comanda completa de ${unit.customerName}`}
                              className="px-2.5 border-l border-white/10 text-[#A69F92] hover:text-[#D4AF37] hover:bg-white/5 cursor-pointer"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                          </Can>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Franja Inferior: Resumen Total a Cocinar (Por Bandeja) — Clickeable */}
      <section className="rounded-2xl border border-white/10 bg-[#1E1C19] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs sm:text-sm font-semibold text-[#A69F92]">
            Resumen Total a Cocinar (Por Bandeja) — Toca cualquier tarjeta para filtrar clientes
          </h3>
          {selectedUnitKey !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedUnitKey('all')}
              className="text-xs text-[#D4AF37] hover:underline cursor-pointer"
            >
              Mostrar todas
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
          {traySummaryCards.map((card) => {
            const isActive = selectedUnitKey === card.unitKey;
            return (
              <button
                key={card.unitKey}
                type="button"
                onClick={() => setSelectedUnitKey(isActive ? 'all' : card.unitKey)}
                className={`text-left rounded-xl border p-3 transition cursor-pointer ${
                  isActive
                    ? 'border-[#D4AF37] bg-[#D4AF37]/20 ring-1 ring-[#D4AF37]'
                    : card.isAllDone
                      ? 'border-emerald-500/45 bg-emerald-500/10 hover:bg-emerald-500/15'
                      : 'border-white/10 bg-[#141311] hover:border-amber-500/50'
                }`}
              >
                <p className="text-xs sm:text-sm font-bold text-[#D4AF37] leading-snug line-clamp-2">
                  {card.unitLabel}
                </p>
                <div className="flex items-center justify-between mt-2 text-xs tabular-nums">
                  <span className="text-[#A69F92]">
                    Total: <strong className="text-[#F7F5F0]">{card.total}</strong>
                  </span>
                  {card.isAllDone ? (
                    <span className="font-bold text-emerald-400">¡Listos!</span>
                  ) : (
                    <span className="font-bold text-amber-400">Faltan {card.pending}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Toast Deshacer 5s */}
      {undoToast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-[#D4AF37]/40 bg-[#141311] shadow-2xl px-4 py-3 flex items-center gap-3 text-xs">
          <span className="text-[#F7F5F0] max-w-[260px] truncate">
            Actualizado: <strong>{undoToast.label}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              toggleKdsUnit(undoToast.unitId);
              setUndoToast(null);
            }}
            className="inline-flex items-center gap-1 font-bold text-[#D4AF37] hover:underline cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" /> Deshacer
          </button>
        </div>
      )}
    </div>
  );
}
