import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Printer,
  Check,
  CheckCircle2,
  Undo2,
  ZoomIn,
  ZoomOut,
  CalendarDays,
  ChefHat,
  ClipboardList,
  Flame,
  MapPin,
  Clock,
  ChevronRight,
  PlayCircle,
} from 'lucide-react';
import {
  KitchenTutorialOverlay,
  type KitchenTourStep,
  type TourTargetId,
} from './KitchenTutorialOverlay';
import {
  buildKdsTraySummary,
  canonicalizeKdsUnitLabel,
  getCanonicalDishGroupKey,
} from '@/lib/kitchen-batching';
import type { KdsProductionUnit, KdsUnitCategory } from '@/types/domain';
import { Can } from '../auth/Can';
import { useOpsStore, type OpsOrder } from '../store/opsStore';
import {
  printKdsFilteredSheet,
  printOrderComanda,
  type PrintFormat,
} from '../components/ComandaPrintHelper';

type KitchenViewMode = 'by_order' | 'by_dish';
type KitchenStatusFilter = 'all' | 'pending' | 'done';

const STATION_META: Array<{
  id: string;
  label: string;
  categories: KdsUnitCategory[];
  badgeCls: string;
}> = [
  {
    id: 'proteins',
    label: 'Carnes y Aves',
    categories: ['carne', 'ave'],
    badgeCls: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  {
    id: 'rice',
    label: 'Arroces',
    categories: ['arroz'],
    badgeCls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  {
    id: 'sides',
    label: 'Papas, Purés y Vegetales',
    categories: ['papa_vegetal'],
    badgeCls: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  {
    id: 'salads',
    label: 'Ensaladas Frescas',
    categories: ['ensalada'],
    badgeCls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  {
    id: 'bakery_extras',
    label: 'Panecillos y Bandejas Personales',
    categories: ['extra', 'personal'],
    badgeCls: 'bg-yellow-500/15 text-yellow-200 border-yellow-500/30',
  },
  {
    id: 'specials',
    label: 'Especiales (Cotizaciones y Fuera de Menú)',
    categories: ['especial'],
    badgeCls: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
  },
  {
    id: 'boquitas',
    label: 'Boquitas y Torrejas',
    categories: ['boquita'],
    badgeCls: 'bg-pink-500/15 text-pink-300 border-pink-500/35',
  },
  {
    id: 'events',
    label: 'Taqueadas, Pupusas y Corporativo',
    categories: ['taqueada', 'pupusas', 'corporativo', 'logistica'],
    badgeCls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
];

export function KdsBoardView() {
  const { orders, kdsUnits, toggleKdsUnit } = useOpsStore();

  const [viewMode, setViewMode] = useState<KitchenViewMode>('by_order');
  const [selectedDate, setSelectedDate] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<KitchenStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDishKey, setSelectedDishKey] = useState<string | null>(null);
  const [printFormat, setPrintFormat] = useState<PrintFormat>('letter_a4');
  const [largeText, setLargeText] = useState(false);
  const [undoToast, setUndoToast] = useState<{ unitId: string; label: string } | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [activeTourTarget, setActiveTourTarget] = useState<TourTargetId | null>(null);

  const handleTourStepChange = useCallback((step: KitchenTourStep) => {
    setActiveTourTarget(step.target);
    if (step.requiredView) {
      setViewMode(step.requiredView);
    }
  }, []);

  const tourRing = (target: TourTargetId) =>
    tourOpen && activeTourTarget === target
      ? 'ring-2 ring-[#D4AF37] ring-offset-2 ring-offset-[#141311] rounded-2xl transition-all duration-300'
      : '';

  // Fechas disponibles ordenadas cronológicamente
  const availableDates = useMemo(
    () => Array.from(new Set(kdsUnits.map((u) => u.eventDate))).sort(),
    [kdsUnits],
  );

  // Si la fecha seleccionada ya no existe, volver a 'all'
  useEffect(() => {
    if (selectedDate !== 'all' && !availableDates.includes(selectedDate)) {
      setSelectedDate('all');
    }
  }, [availableDates, selectedDate]);

  // Unidades filtradas por fecha
  const dayUnits = useMemo(() => {
    if (selectedDate === 'all') return kdsUnits;
    return kdsUnits.filter((u) => u.eventDate === selectedDate);
  }, [kdsUnits, selectedDate]);

  // Búsqueda
  const searchedUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return dayUnits;
    return dayUnits.filter(
      (u) =>
        u.customerName.toLowerCase().includes(q) ||
        u.orderCode.toLowerCase().includes(q) ||
        u.unitLabel.toLowerCase().includes(q),
    );
  }, [dayUnits, searchQuery]);

  // Pedidos agrupados para Vista 1 ("Por Pedido / Armado")
  const orderGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        orderId: string;
        orderCode: string;
        customerName: string;
        eventDate: string;
        eventTime: string;
        order?: OpsOrder;
        units: KdsProductionUnit[];
      }
    >();

    for (const u of searchedUnits) {
      let group = map.get(u.orderId);
      if (!group) {
        group = {
          orderId: u.orderId,
          orderCode: u.orderCode,
          customerName: u.customerName,
          eventDate: u.eventDate,
          eventTime: u.eventTime,
          order: orders.find((o) => o.id === u.orderId),
          units: [],
        };
        map.set(u.orderId, group);
      }
      group.units.push(u);
    }

    const list = Array.from(map.values()).filter((g) => {
      const done = g.units.every((u) => u.isServed);
      if (statusFilter === 'pending') return !done;
      if (statusFilter === 'done') return done;
      return true;
    });

    // Ordenar: pendientes primero, luego por fecha y hora de entrega
    return list.sort((a, b) => {
      const aDone = a.units.every((u) => u.isServed);
      const bDone = b.units.every((u) => u.isServed);
      if (aDone !== bDone) return aDone ? 1 : -1;
      return `${a.eventDate} ${a.eventTime}`.localeCompare(`${b.eventDate} ${b.eventTime}`);
    });
  }, [searchedUnits, orders, statusFilter]);

  // Resumen por platillo para Vista 2 ("Qué Cocinar en Total")
  const dishSummaries = useMemo(() => {
    const cards = buildKdsTraySummary(dayUnits);
    const categoryByKey = new Map<string, KdsUnitCategory>();
    for (const u of dayUnits) {
      const gKey = getCanonicalDishGroupKey(u);
      if (!categoryByKey.has(gKey)) {
        categoryByKey.set(gKey, u.category);
      }
    }

    const q = searchQuery.trim().toLowerCase();
    return cards
      .map((c) => ({
        ...c,
        category: categoryByKey.get(getCanonicalDishGroupKey(c)) ?? c.category ?? 'extra',
      }))
      .filter((c) => {
        if (q && !c.unitLabel.toLowerCase().includes(q)) return false;
        if (statusFilter === 'pending') return !c.isAllDone;
        if (statusFilter === 'done') return c.isAllDone;
        return true;
      });
  }, [dayUnits, searchQuery, statusFilter]);

  const selectedDishSummary = dishSummaries.find((d) => d.unitKey === selectedDishKey) ?? null;

  const selectedDishUnits = useMemo(() => {
    if (!selectedDishSummary) return [];
    const targetGroupKey = getCanonicalDishGroupKey(selectedDishSummary);
    return dayUnits
      .filter((u) => getCanonicalDishGroupKey(u) === targetGroupKey)
      .sort((a, b) => {
        if (a.isServed !== b.isServed) return a.isServed ? 1 : -1;
        return `${a.eventDate} ${a.eventTime}`.localeCompare(`${b.eventDate} ${b.eventTime}`);
      });
  }, [dayUnits, selectedDishSummary]);

  const totalUnits = dayUnits.length;
  const servedUnits = dayUnits.filter((u) => u.isServed).length;
  const pendingUnits = totalUnits - servedUnits;
  const pendingApprovalForDate = orders.filter(
    (o) =>
      o.status === 'pending_review' &&
      (selectedDate === 'all' || o.eventDate === selectedDate),
  ).length;

  const handleToggleUnit = (unit: KdsProductionUnit) => {
    const res = toggleKdsUnit(unit.id);
    if (!res) return;
    setUndoToast({ unitId: unit.id, label: res.unitLabel });
    window.setTimeout(() => {
      setUndoToast((cur) => (cur?.unitId === unit.id ? null : cur));
    }, 4500);
  };

  const handleCompleteEntireOrder = (units: KdsProductionUnit[]) => {
    const allServed = units.every((u) => u.isServed);
    for (const u of units) {
      if (allServed ? u.isServed : !u.isServed) {
        toggleKdsUnit(u.id);
      }
    }
  };

  // Conteo de pedidos por fecha para las píldoras
  const ordersCountByDate = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const u of kdsUnits) {
      const set = map.get(u.eventDate) ?? new Set<string>();
      set.add(u.orderId);
      map.set(u.eventDate, set);
    }
    return map;
  }, [kdsUnits]);

  return (
    <div className="space-y-5 oneui-enter">
      {/* 1. Cabecera Clara de Cocina */}
      <div
        data-kds-tour="header"
        className={`rounded-3xl oneui-glass p-4 sm:p-5 space-y-4 ${tourRing('header')}`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
              <ChefHat className="w-5 h-5 text-[#D4AF37]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-serif text-xl sm:text-2xl font-semibold">
                  Tablero de Cocina y Empaque
                </h1>
                <button
                  type="button"
                  onClick={() => setTourOpen(true)}
                  className="rounded-full border border-[#D4AF37]/45 bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  Tutorial con Voz
                </button>
              </div>
              <p className="text-xs text-[#A69F92] mt-0.5">
                Cambia entre <strong>Por Pedido</strong> (para armar cada entrega) y{' '}
                <strong>Qué Cocinar</strong> (totales por platillo).
              </p>
            </div>
          </div>

          {/* Indicadores en grande */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-xl bg-[#141311] border border-white/10 px-3.5 py-2 text-center">
              <p className="text-[10px] uppercase tracking-wider text-[#A69F92]">Pedidos</p>
              <p className="text-lg sm:text-xl font-extrabold text-[#F7F5F0] tabular-nums">
                {new Set(dayUnits.map((u) => u.orderId)).size}
              </p>
            </div>
            <div className="rounded-xl bg-[#141311] border border-amber-500/30 px-3.5 py-2 text-center">
              <p className="text-[10px] uppercase tracking-wider text-amber-300">Por Servir</p>
              <p className="text-lg sm:text-xl font-extrabold text-amber-400 tabular-nums">
                {pendingUnits}
              </p>
            </div>
            <div className="rounded-xl bg-[#141311] border border-emerald-500/30 px-3.5 py-2 text-center">
              <p className="text-[10px] uppercase tracking-wider text-emerald-300">Listos</p>
              <p className="text-lg sm:text-xl font-extrabold text-emerald-400 tabular-nums">
                {servedUnits}
              </p>
            </div>
          </div>
        </div>

        {/* Selector de Fechas en Píldoras (scroll horizontal suave en móvil) */}
        <div
          data-kds-tour="dates"
          className={`flex items-center gap-2 pt-2 border-t border-white/10 p-1 overflow-x-auto no-scrollbar ${tourRing('dates')}`}
        >
          <span className="inline-flex items-center gap-1.5 text-xs text-[#A69F92] mr-1 shrink-0">
            <CalendarDays className="w-3.5 h-3.5 text-[#D4AF37]" />
            Fecha:
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedDate('all');
              setSelectedDishKey(null);
            }}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold oneui-press cursor-pointer ${
              selectedDate === 'all'
                ? 'bg-[#D4AF37] text-[#141311]'
                : 'bg-[#141311]/80 border border-white/10 text-[#F7F5F0]/80 hover:border-[#D4AF37]/50'
            }`}
          >
            Todas ({new Set(kdsUnits.map((u) => u.orderId)).size})
          </button>
          {availableDates.map((d) => {
            const count = ordersCountByDate.get(d)?.size ?? 0;
            const active = selectedDate === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setSelectedDate(d);
                  setSelectedDishKey(null);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold tabular-nums oneui-press cursor-pointer ${
                  active
                    ? 'bg-[#D4AF37] text-[#141311]'
                    : 'bg-[#141311]/80 border border-white/10 text-[#F7F5F0]/80 hover:border-[#D4AF37]/50'
                }`}
              >
                {d} ({count})
              </button>
            );
          })}
        </div>

        {/* Selector de Modo + Buscador + Estado + Imprimir */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-white/10">
          {/* 2 Modos Principales */}
          <div className="grid grid-cols-2 rounded-xl bg-[#141311] p-1 border border-white/10 w-full md:w-auto">
            <button
              type="button"
              onClick={() => setViewMode('by_order')}
              className={`rounded-lg px-3.5 py-2 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                viewMode === 'by_order'
                  ? 'bg-[#D4AF37] text-[#141311]'
                  : 'text-[#A69F92] hover:text-white'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              Por Pedido (Armado)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('by_dish')}
              className={`rounded-lg px-3.5 py-2 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                viewMode === 'by_dish'
                  ? 'bg-[#D4AF37] text-[#141311]'
                  : 'text-[#A69F92] hover:text-white'
              }`}
            >
              <Flame className="w-4 h-4" />
              Qué Cocinar (Totales)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 md:justify-end">
            {/* Buscador */}
            <div className="relative flex-1 sm:flex-initial sm:w-56">
              <Search className="w-3.5 h-3.5 text-[#A69F92] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar cliente o plato..."
                className="w-full rounded-xl bg-[#141311] border border-white/15 pl-8 pr-3 py-2 text-xs text-[#F7F5F0] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            {/* Filtro Pendientes / Listos */}
            <div className="inline-flex rounded-xl bg-[#141311] border border-white/10 p-0.5 text-xs">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'pending', label: 'Pendientes' },
                  { id: 'done', label: 'Listos' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`rounded-lg px-2.5 py-1.5 font-semibold cursor-pointer transition ${
                    statusFilter === st.id
                      ? 'bg-white/15 text-white'
                      : 'text-[#A69F92] hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Imprimir + Zoom */}
            <div
              data-kds-tour="print"
              className={`flex items-center gap-1.5 p-0.5 ${tourRing('print')}`}
            >
              <select
                value={printFormat}
                onChange={(e) => setPrintFormat(e.target.value as PrintFormat)}
                className="rounded-xl bg-[#141311] border border-white/15 px-2.5 py-2 text-xs"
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
                      filterLabel:
                        selectedDishSummary?.unitLabel ??
                        (viewMode === 'by_order' ? 'Hoja de Armado por Pedido' : 'Producción Total'),
                      units: selectedDishKey ? selectedDishUnits : searchedUnits,
                      format: printFormat,
                      mode:
                        viewMode === 'by_dish' && !selectedDishKey
                          ? 'production_list'
                          : viewMode === 'by_order' && !selectedDishKey
                            ? 'by_order_list'
                            : 'filtered_sheet',
                      orders,
                    })
                  }
                  className="rounded-xl border border-white/15 bg-[#141311] hover:border-[#D4AF37] px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#D4AF37]" />
                  Imprimir
                </button>
              </Can>
              <button
                type="button"
                onClick={() => setLargeText((v) => !v)}
                title="Cambiar tamaño de letra"
                className="rounded-xl border border-white/15 bg-[#141311] hover:border-[#D4AF37] p-2 text-[#A69F92] hover:text-white cursor-pointer"
              >
                {largeText ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Aviso si hay pedidos en revisión (aún no aprobados) */}
      {pendingApprovalForDate > 0 && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          Tienes <strong>{pendingApprovalForDate}</strong> pedido(s) pendientes de aprobar en{' '}
          <strong>Pedidos y Agenda</strong>. En cuanto los apruebes o registres su abono aparecerán aquí en cocina.
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODO 1: VISTA POR PEDIDO (ARMADO Y EMPAQUE)                           */}
      {/* ===================================================================== */}
      {viewMode === 'by_order' && (
        <div data-kds-tour="board_orders" className={tourRing('board_orders')}>
          {orderGroups.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#1E1C19] p-12 text-center space-y-2">
              <ChefHat className="w-10 h-10 text-[#D4AF37]/40 mx-auto" />
              <p className="text-sm font-semibold text-[#F7F5F0]">
                No hay pedidos en cocina con este filtro
              </p>
              <p className="text-xs text-[#A69F92]">
                Prueba cambiar la fecha o el filtro de estado arriba.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {orderGroups.map((group) => {
                const servedInOrder = group.units.filter((u) => u.isServed).length;
                const totalInOrder = group.units.length;
                const allDone = servedInOrder === totalInOrder;
                const pct = totalInOrder > 0 ? Math.round((servedInOrder / totalInOrder) * 100) : 0;

                return (
                  <div
                    key={group.orderId}
                    className={`rounded-3xl flex flex-col overflow-hidden oneui-enter ${
                      allDone
                        ? 'oneui-glass border-emerald-500/35 opacity-80'
                        : 'oneui-glass-gold'
                    }`}
                  >
                    {/* Cabecera del Pedido */}
                    <div className="px-4 py-3.5 bg-[#141311] border-b border-white/10 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-lg bg-[#D4AF37] text-[#141311] font-extrabold px-2 py-0.5 text-xs tabular-nums">
                              <Clock className="w-3 h-3" />
                              {group.eventTime}
                            </span>
                            <span className="text-[11px] font-bold text-[#D4AF37] tabular-nums">
                              #{group.orderCode}
                            </span>
                            {selectedDate === 'all' && (
                              <span className="text-[11px] text-[#A69F92] tabular-nums">
                                · {group.eventDate}
                              </span>
                            )}
                          </div>
                          <h3
                            className={`font-extrabold uppercase tracking-wide mt-1.5 truncate ${
                              largeText ? 'text-lg' : 'text-base'
                            } ${allDone ? 'text-emerald-300' : 'text-[#F7F5F0]'}`}
                          >
                            {group.customerName}
                          </h3>
                        </div>

                        <span
                          className={`shrink-0 text-[11px] font-extrabold px-2.5 py-1 rounded-full tabular-nums ${
                            allDone
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {allDone ? '¡LISTO!' : `${servedInOrder}/${totalInOrder}`}
                        </span>
                      </div>

                      {/* Barra de progreso del pedido */}
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            allDone ? 'bg-emerald-400' : 'bg-[#D4AF37]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      {group.order?.hasCateringMobilization && (
                        <p className="text-[11px] text-indigo-300 inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          En sitio: {group.order.locationNotes || 'Con movilización'}
                        </p>
                      )}
                      {group.order?.notes && (
                        <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                          Nota: {group.order.notes}
                        </p>
                      )}
                    </div>

                    {/* Checklist de platos/bandejas del cliente */}
                    <div className="p-3 space-y-1.5 flex-1">
                      {group.units.map((unit) => (
                        <button
                          key={unit.id}
                          type="button"
                          onClick={() => handleToggleUnit(unit)}
                          className={`w-full text-left rounded-xl border px-3 py-2.5 flex items-center gap-3 transition cursor-pointer ${
                            unit.isServed
                              ? 'border-white/5 bg-[#141311]/50 opacity-60'
                              : 'border-white/10 bg-[#141311] hover:border-[#D4AF37]/50'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-lg border-2 shrink-0 flex items-center justify-center transition ${
                              unit.isServed
                                ? 'bg-emerald-500 border-emerald-500 text-[#141311]'
                                : 'border-white/30 bg-transparent'
                            }`}
                          >
                            {unit.isServed && <Check className="w-4 h-4 stroke-[3]" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`font-semibold leading-snug ${
                                largeText ? 'text-sm' : 'text-xs sm:text-sm'
                              } ${unit.isServed ? 'line-through text-[#A69F92]' : 'text-[#F7F5F0]'}`}
                            >
                              {canonicalizeKdsUnitLabel(unit.unitLabel)}
                            </p>
                            {unit.trayTotalForItem > 1 && (
                              <span className="text-[10px] text-[#D4AF37] font-semibold tabular-nums">
                                Bandeja {unit.trayIndex} de {unit.trayTotalForItem}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Pie de tarjeta: Marcar todo + Imprimir */}
                    <div className="px-3.5 py-2.5 bg-[#141311]/80 border-t border-white/10 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleCompleteEntireOrder(group.units)}
                        className={`flex-1 rounded-xl py-2 px-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                          allDone
                            ? 'bg-white/5 hover:bg-white/10 text-[#A69F92]'
                            : 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {allDone ? 'Reabrir Pedido' : 'Marcar Todo Listo'}
                      </button>
                      {group.order && (
                        <Can permission="kds:print_comanda">
                          <button
                            type="button"
                            onClick={() => printOrderComanda(group.order!, printFormat)}
                            className="rounded-xl border border-white/15 bg-[#1E1C19] hover:border-[#D4AF37] px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            title="Imprimir comanda del cliente"
                          >
                            <Printer className="w-3.5 h-3.5 text-[#D4AF37]" />
                            Comanda
                          </button>
                        </Can>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODO 2: QUÉ COCINAR EN TOTAL (POR ESTACIÓN Y PLATILLO)                */}
      {/* ===================================================================== */}
      {viewMode === 'by_dish' && (
        <div
          data-kds-tour="board_dishes"
          className={`grid grid-cols-1 lg:grid-cols-12 gap-5 items-start ${tourRing('board_dishes')}`}
        >
          {/* Lista agrupada por estación */}
          <div className={`${selectedDishKey ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-5`}>
            {dishSummaries.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#1E1C19] p-12 text-center text-sm text-[#A69F92]">
                No hay platillos por preparar con este filtro.
              </div>
            ) : (
              STATION_META.map((station) => {
                const items = dishSummaries.filter((d) =>
                  station.categories.includes(d.category),
                );
                if (items.length === 0) return null;

                return (
                  <section
                    key={station.id}
                    className="rounded-3xl oneui-glass p-4 sm:p-5 space-y-3 oneui-enter"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${station.badgeCls}`}
                      >
                        {station.label}
                      </span>
                      <span className="text-xs text-[#A69F92] tabular-nums">
                        {items.reduce((s, i) => s + i.pending, 0)} pendientes
                      </span>
                    </div>

                    <div
                      className={`grid grid-cols-1 sm:grid-cols-2 ${
                        selectedDishKey ? 'xl:grid-cols-2' : 'xl:grid-cols-3'
                      } gap-2.5`}
                    >
                      {items.map((card) => {
                        const active = selectedDishKey === card.unitKey;
                        const pct =
                          card.total > 0 ? Math.round((card.served / card.total) * 100) : 0;

                        return (
                          <button
                            key={card.unitKey}
                            type="button"
                            onClick={() =>
                              setSelectedDishKey(active ? null : card.unitKey)
                            }
                            className={`text-left rounded-xl border p-3.5 transition cursor-pointer flex flex-col justify-between gap-2.5 ${
                              active
                                ? 'border-[#D4AF37] bg-[#D4AF37]/15 ring-1 ring-[#D4AF37]'
                                : card.isAllDone
                                  ? 'border-emerald-500/35 bg-emerald-500/10 opacity-75'
                                  : 'border-white/10 bg-[#141311] hover:border-[#D4AF37]/50'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                {station.id === 'specials' && (
                                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#D4AF37] mb-0.5 truncate">
                                    {Array.from(
                                      new Set(
                                        dayUnits
                                          .filter(
                                            (u) =>
                                              getCanonicalDishGroupKey(u) ===
                                              getCanonicalDishGroupKey(card),
                                          )
                                          .map((u) => `${u.customerName} · ${u.eventTime}`),
                                      ),
                                    ).join(', ')}
                                  </p>
                                )}
                                <p
                                  className={`font-bold leading-snug ${
                                    largeText ? 'text-base' : 'text-sm'
                                  } text-[#F7F5F0]`}
                                >
                                  {card.unitLabel}
                                </p>
                              </div>
                              <ChevronRight
                                className={`w-4 h-4 shrink-0 text-[#D4AF37] transition-transform ${
                                  active ? 'rotate-90' : ''
                                }`}
                              />
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-baseline justify-between tabular-nums">
                                <span className="text-xs text-[#A69F92]">
                                  Total: <strong className="text-white">{card.total}</strong>
                                </span>
                                {card.isAllDone ? (
                                  <span className="text-xs font-extrabold text-emerald-400">
                                    ¡Todo listo!
                                  </span>
                                ) : (
                                  <span className="text-sm font-extrabold text-amber-400">
                                    Faltan {card.pending}
                                  </span>
                                )}
                              </div>
                              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full ${
                                    card.isAllDone ? 'bg-emerald-400' : 'bg-[#D4AF37]'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })
            )}
          </div>

          {/* Panel lateral: Quiénes pidieron este plato (en móvil sube arriba para acceso inmediato) */}
          {selectedDishKey && selectedDishSummary && (
            <aside className="order-first lg:order-last lg:col-span-5 rounded-3xl oneui-glass-gold p-4 sm:p-5 space-y-3 lg:sticky lg:top-4 oneui-enter">
              <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-[#D4AF37] font-semibold">
                    Clientes con este plato
                  </span>
                  <h3 className="font-serif text-lg font-semibold leading-snug">
                    {selectedDishSummary.unitLabel}
                  </h3>
                  <p className="text-xs text-[#A69F92] mt-0.5 tabular-nums">
                    {selectedDishSummary.served} listos · {selectedDishSummary.pending} por servir
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDishKey(null)}
                  className="text-xs text-[#A69F92] hover:text-white underline cursor-pointer"
                >
                  Cerrar
                </button>
              </div>

              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {selectedDishUnits.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleToggleUnit(u)}
                    className={`w-full text-left rounded-xl border px-3.5 py-3 flex items-center justify-between gap-3 transition cursor-pointer ${
                      u.isServed
                        ? 'border-white/5 bg-[#141311]/50 opacity-60'
                        : 'border-amber-500/40 bg-[#141311] hover:border-[#D4AF37]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg border-2 shrink-0 flex items-center justify-center ${
                          u.isServed
                            ? 'bg-emerald-500 border-emerald-500 text-[#141311]'
                            : 'border-white/35'
                        }`}
                      >
                        {u.isServed && <Check className="w-4 h-4 stroke-[3]" />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`font-bold uppercase text-xs sm:text-sm truncate ${
                            u.isServed ? 'line-through text-[#A69F92]' : 'text-[#F7F5F0]'
                          }`}
                        >
                          {u.customerName}
                        </p>
                        <p className="text-[11px] text-[#A69F92] tabular-nums">
                          #{u.orderCode} · {u.eventDate} · {u.eventTime}
                          {u.trayTotalForItem > 1
                            ? ` · Bandeja ${u.trayIndex}/${u.trayTotalForItem}`
                            : ''}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </aside>
          )}
        </div>
      )}

      {/* Toast Deshacer 4.5s */}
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
      {/* Tutorial Interactivo con Voz Narrada */}
      <KitchenTutorialOverlay
        open={tourOpen}
        onClose={() => {
          setTourOpen(false);
          setActiveTourTarget(null);
        }}
        onStepChange={handleTourStepChange}
      />
    </div>
  );
}
