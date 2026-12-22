import { useMemo, useState } from 'react';
import {
  CalendarDays,
  Search,
  Plus,
  Printer,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  MapPin,
  AlertTriangle,
  Trash2,
  Eye,
  Pencil,
  Filter,
  RefreshCw,
} from 'lucide-react';
import { formatLempiras } from '@/lib/pricing';
import type { EventType, OrderStatus, PaymentStatus } from '@/types/domain';
import { useAuth } from '../auth/AuthContext';
import { Can } from '../auth/Can';
import { useOpsStore, type OpsOrder } from '../store/opsStore';
import { OrderDetailDrawer } from './OrderDetailDrawer';
import { ManualOrderModal } from './ManualOrderModal';
import { printOrderComanda } from '../components/ComandaPrintHelper';

const STATUS_META: Record<OrderStatus, { label: string; cls: string }> = {
  pending_review: { label: 'Pendiente Aprobar', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/35' },
  approved: { label: 'Aprobado (Sin Abono)', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/35' },
  confirmed: { label: 'Confirmado', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35' },
  in_preparation: { label: 'En Cocina', cls: 'bg-orange-500/20 text-orange-300 border-orange-500/35' },
  ready: { label: 'Listo', cls: 'bg-lime-500/20 text-lime-300 border-lime-500/35' },
  delivered: { label: 'Entregado', cls: 'bg-white/10 text-white/75 border-white/15' },
  denied: { label: 'Denegado', cls: 'bg-red-500/20 text-red-300 border-red-500/35' },
  cancelled: { label: 'Cancelado', cls: 'bg-red-500/15 text-red-300/80 border-red-500/30' },
};

const EVENT_TYPE_LABEL: Record<EventType, string> = {
  seasonal: 'Navideño',
  corporate: 'Corporativo',
  casual: 'Taqueada / Pupusas',
  boquitas: 'Boquitas',
  custom: 'Personalizado',
};

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export function OrdersAgendaView() {
  const { user } = useAuth();
  const {
    orders,
    syncError,
    isSyncing,
    clearSyncError,
    syncFromSupabase,
    approveOrder,
    denyOrder,
    cleanSandboxData,
    deleteOrder,
  } = useOpsStore();

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [openInEditMode, setOpenInEditMode] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<OpsOrder | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);

  // Calendario (inicia en Diciembre 2026 si hay pedidos allí, o mes actual)
  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(11); // 0-indexed: 11 = Diciembre
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>('');

  // Filtros combinables
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | 'all'>('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<EventType | 'all'>('all');
  const [onlyMobilization, setOnlyMobilization] = useState(false);
  const [cleanNotice, setCleanNotice] = useState<string | null>(null);

  const selectedOrder = orders.find((o) => o.id === selectedOrderId) ?? null;

  // KPIs
  const kpis = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'denied' && o.status !== 'cancelled');
    return {
      collected: activeOrders.reduce((s, o) => s + o.paidAmount, 0),
      receivable: activeOrders.reduce((s, o) => s + o.balanceDue, 0),
      pendingReview: orders.filter((o) => o.status === 'pending_review').length,
      totalActive: activeOrders.length,
    };
  }, [orders]);

  // Mapa de pedidos por fecha YYYY-MM-DD para el calendario
  const ordersByDate = useMemo(() => {
    const map = new Map<string, OpsOrder[]>();
    for (const o of orders) {
      if (o.status === 'denied' || o.status === 'cancelled') continue;
      const list = map.get(o.eventDate) ?? [];
      list.push(o);
      map.set(o.eventDate, list);
    }
    return map;
  }, [orders]);

  // Pedidos filtrados
  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((o) => {
        if (selectedDateFilter && o.eventDate !== selectedDateFilter) return false;
        if (statusFilter !== 'all' && o.status !== statusFilter) return false;
        if (paymentFilter !== 'all' && o.paymentStatus !== paymentFilter) return false;
        if (eventTypeFilter !== 'all' && o.eventType !== eventTypeFilter) return false;
        if (onlyMobilization && !o.hasCateringMobilization) return false;
        if (q) {
          const hay = `${o.orderCode} ${o.customerName} ${o.customerPhone} ${o.items.map((i) => i.name).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => `${a.eventDate} ${a.eventTime}`.localeCompare(`${b.eventDate} ${b.eventTime}`));
  }, [orders, selectedDateFilter, statusFilter, paymentFilter, eventTypeFilter, onlyMobilization, search]);

  // Matriz del calendario mensual (Lunes a Domingo)
  const calendarDays = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const startWeekday = (firstDay.getDay() + 6) % 7; // 0 = Lunes
    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startWeekday; i += 1) cells.push({ iso: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, dayNum: d });
    }
    return cells;
  }, [calYear, calMonth]);

  const shiftMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  const handleCleanSandbox = () => {
    const res = cleanSandboxData();
    setCleanNotice(`Se limpiaron ${res.ordersDeleted} pedido(s) de prueba.`);
    window.setTimeout(() => setCleanNotice(null), 3500);
  };

  return (
    <div className="space-y-5 oneui-enter">
      {/* Encabezado + Acciones */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold">Pedidos, Agenda y Calendario</h1>
          <p className="text-xs text-[#A69F92] mt-0.5">
            Administra cupos, revisa fechas reservadas, registra abonos e imprime comandas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void syncFromSupabase()}
            disabled={isSyncing}
            className="rounded-xl border border-white/15 bg-[#1E1C19] hover:border-[#D4AF37]/50 text-[#F7F5F0] px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
            title="Actualizar pedidos desde la nube"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#D4AF37] ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Sincronizando...' : 'Sincronizar'}
          </button>
          {(user?.isSandboxAccount || orders.some((o) => o.isTestOrder)) && (
            <button
              type="button"
              onClick={handleCleanSandbox}
              className="rounded-xl border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-200 px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpiar Pruebas ({orders.filter((o) => o.isTestOrder).length})
            </button>
          )}
          <Can permission="orders:create_manual">
            <button
              type="button"
              onClick={() => setShowManualModal(true)}
              className="rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-bold px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nuevo Pedido Manual
            </button>
          </Can>
        </div>
      </div>

      {syncError && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-3 text-xs text-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            <strong>Error de sincronización:</strong> {syncError}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void syncFromSupabase()}
              className="rounded-lg bg-red-500/30 hover:bg-red-500/45 px-2.5 py-1 font-semibold cursor-pointer"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={clearSyncError}
              className="rounded-lg border border-red-400/30 px-2.5 py-1 hover:bg-red-500/20 cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {cleanNotice && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {cleanNotice}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-3xl oneui-glass p-4 oneui-press">
          <p className="text-[11px] sm:text-xs text-[#A69F92]">Ingresos Cobrados</p>
          <p className="text-lg sm:text-2xl font-extrabold text-emerald-400 tabular-nums mt-1">
            {formatLempiras(kpis.collected)}
          </p>
        </div>
        <div className="rounded-3xl oneui-glass-gold p-4 oneui-press">
          <p className="text-[11px] sm:text-xs text-[#A69F92]">Saldos por Cobrar</p>
          <p className="text-lg sm:text-2xl font-extrabold text-[#D4AF37] tabular-nums mt-1">
            {formatLempiras(kpis.receivable)}
          </p>
        </div>
        <div className="rounded-3xl oneui-glass border-amber-500/30 p-4 oneui-press">
          <p className="text-[11px] sm:text-xs text-[#A69F92]">Pendientes Aprobar</p>
          <p className="text-lg sm:text-2xl font-extrabold text-amber-300 tabular-nums mt-1">
            {kpis.pendingReview}
          </p>
        </div>
        <div className="rounded-3xl oneui-glass p-4 oneui-press">
          <p className="text-[11px] sm:text-xs text-[#A69F92]">Eventos Activos</p>
          <p className="text-lg sm:text-2xl font-extrabold text-[#F7F5F0] tabular-nums mt-1">
            {kpis.totalActive}
          </p>
        </div>
      </div>

      {/* Calendario Interactivo de Reservas */}
      <section className="rounded-3xl oneui-glass p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="font-serif text-lg font-semibold">
              {MONTH_NAMES[calMonth]} {calYear}
            </h2>
            {selectedDateFilter && (
              <button
                type="button"
                onClick={() => setSelectedDateFilter('')}
                className="ml-2 text-[11px] bg-[#D4AF37]/20 text-[#D4AF37] px-2.5 py-0.5 rounded-full hover:bg-[#D4AF37]/30 cursor-pointer"
              >
                Filtrando: {selectedDateFilter} ×
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="p-2 rounded-lg bg-[#141311] border border-white/10 hover:border-[#D4AF37]/50 cursor-pointer"
              aria-label="Mes anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="p-2 rounded-lg bg-[#141311] border border-white/10 hover:border-[#D4AF37]/50 cursor-pointer"
              aria-label="Mes siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] text-[#A69F92] font-semibold">
          {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {calendarDays.map((cell, i) => {
            if (!cell.iso) {
              return <div key={`empty-${i}`} className="h-14 sm:h-20 rounded-2xl bg-[#141311]/40" />;
            }
            const dayOrders = ordersByDate.get(cell.iso) ?? [];
            const hasPending = dayOrders.some((o) => o.status === 'pending_review');
            const hasCatering = dayOrders.some((o) => o.hasCateringMobilization);
            const isSelected = selectedDateFilter === cell.iso;

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelectedDateFilter(isSelected ? '' : cell.iso!)}
                className={`h-14 sm:h-20 rounded-2xl border p-1.5 text-left flex flex-col justify-between oneui-press cursor-pointer ${
                  isSelected
                    ? 'border-[#D4AF37] bg-[#D4AF37]/20 shadow-lg shadow-[#D4AF37]/10'
                    : dayOrders.length > 0
                      ? 'border-[#D4AF37]/35 bg-[#141311]/85 hover:border-[#D4AF37]'
                      : 'border-white/5 bg-[#141311]/55 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] sm:text-xs font-bold tabular-nums">{cell.dayNum}</span>
                  {hasPending && <span className="w-2 h-2 rounded-full bg-amber-400" title="Pendiente aprobar" />}
                </div>
                {dayOrders.length > 0 && (
                  <div className="space-y-0.5">
                    <span className="sm:hidden inline-flex items-center justify-center w-full text-[10px] font-extrabold bg-[#D4AF37] text-[#141311] rounded-full py-0.5 tabular-nums">
                      {dayOrders.length}
                    </span>
                    <span className="hidden sm:block text-[10px] font-bold bg-[#D4AF37] text-[#141311] rounded-lg px-1.5 py-0.5 truncate tabular-nums">
                      {dayOrders.length} {dayOrders.length === 1 ? 'pedido' : 'pedidos'}
                    </span>
                    {hasCatering && (
                      <span className="hidden sm:block text-[9px] text-indigo-300 truncate">
                        • Catering/Sitio
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Barra de Filtros Avanzados */}
      <section className="rounded-3xl oneui-glass p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
          <Filter className="w-3.5 h-3.5" />
          Filtros de Pedidos
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#A69F92] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cliente, teléfono o código..."
              className="w-full rounded-xl bg-white/[0.03] backdrop-blur-md border border-white/12 hover:border-white/20 pl-9 pr-3 py-2 text-xs text-[#F7F5F0] focus:border-[#D4AF37] focus:outline-none transition-all duration-200"
            />
          </div>

          <input
            type="date"
            value={selectedDateFilter}
            onChange={(e) => setSelectedDateFilter(e.target.value)}
            className="rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as OrderStatus | 'all')}
            className="rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
          >
            <option value="all">Todos los estados</option>
            {Object.entries(STATUS_META).map(([k, m]) => (
              <option key={k} value={k}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={eventTypeFilter}
            onChange={(e) => setEventTypeFilter(e.target.value as EventType | 'all')}
            className="rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
          >
            <option value="all">Todos los eventos</option>
            {Object.entries(EVENT_TYPE_LABEL).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as PaymentStatus | 'all')}
            className="rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
          >
            <option value="all">Cualquier pago</option>
            <option value="unpaid">Sin pago</option>
            <option value="partial">Abono parcial</option>
            <option value="paid">Pagado total</option>
          </select>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#A69F92] cursor-pointer">
          <input
            type="checkbox"
            checked={onlyMobilization}
            onChange={(e) => setOnlyMobilization(e.target.checked)}
            className="accent-[#D4AF37]"
          />
          Mostrar solo eventos con movilización / catering en sitio
        </label>
      </section>

      {/* Lista Maestra de Pedidos */}
      <section className="space-y-3">
        <p className="text-xs text-[#A69F92]">
          Mostrando <strong className="text-[#F7F5F0] tabular-nums">{filteredOrders.length}</strong> pedido(s)
        </p>

        {filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#1E1C19] p-10 text-center text-sm text-[#A69F92]">
            No hay pedidos que coincidan con los filtros actuales.
          </div>
        ) : (
          filteredOrders.map((order) => {
            const st = STATUS_META[order.status];
            const pct =
              order.totalAmount > 0
                ? Math.min(100, Math.round((order.paidAmount / order.totalAmount) * 100))
                : 0;

            return (
              <div
                key={order.id}
                className="rounded-3xl oneui-glass hover:border-[#D4AF37]/45 p-4 sm:p-5 transition space-y-3 oneui-enter"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-[#D4AF37] tabular-nums">
                        #{order.orderCode}
                      </span>
                      <span className={`text-[11px] font-semibold border px-2.5 py-0.5 rounded-full ${st.cls}`}>
                        {st.label}
                      </span>
                      <span className="text-[11px] font-semibold bg-white/5 text-[#F7F5F0]/80 px-2.5 py-0.5 rounded-full">
                        {EVENT_TYPE_LABEL[order.eventType]}
                      </span>
                      {order.hasCateringMobilization && (
                        <span className="text-[11px] font-semibold bg-indigo-500/20 text-indigo-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> Con Movilización / Catering
                        </span>
                      )}
                      {order.isShortNotice && (
                        <span className="text-[11px] font-semibold bg-red-500/20 text-red-300 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> &lt; 3 días
                        </span>
                      )}
                    </div>

                    <h3 className="font-semibold text-base text-[#F7F5F0]">
                      {order.customerName}{' '}
                      <span className="text-xs font-normal text-[#A69F92]">
                        · {order.eventDate} · {order.eventTime} · WA {order.customerPhone}
                      </span>
                    </h3>

                    <p className="text-xs text-[#A69F92] line-clamp-2">
                      {order.items.map((i) => `${i.quantity}x ${i.name}`).join(' | ')}
                    </p>
                  </div>

                  {/* Barra de Pago + Acciones */}
                  <div className="flex flex-col sm:items-end gap-2.5 shrink-0 w-full lg:w-auto lg:min-w-[280px]">
                    <div className="w-full space-y-1">
                      <div className="flex justify-between text-xs tabular-nums">
                        <span className="text-emerald-400 font-semibold">
                          Abonado {formatLempiras(order.paidAmount)}
                        </span>
                        <span className="text-[#A69F92]">
                          / {formatLempiras(order.totalAmount)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${pct >= 100 ? 'bg-emerald-400' : 'bg-[#D4AF37]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto">
                      {order.status === 'pending_review' && (
                        <Can permission="orders:approve_deny">
                          <button
                            type="button"
                            onClick={() => approveOrder(order.id)}
                            className="rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-[#141311] font-bold px-3 py-2 sm:py-1.5 text-xs inline-flex items-center justify-center gap-1 cursor-pointer oneui-press"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Aceptar
                          </button>
                          <button
                            type="button"
                            onClick={() => denyOrder(order.id, 'Sin cupo en cocina')}
                            className="rounded-2xl bg-red-500/20 border border-red-500/40 text-red-200 hover:bg-red-500/30 font-bold px-3 py-2 sm:py-1.5 text-xs inline-flex items-center justify-center gap-1 cursor-pointer oneui-press"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Denegar
                          </button>
                        </Can>
                      )}
                      <Can permission="kds:print_comanda">
                        <button
                          type="button"
                          onClick={() => printOrderComanda(order, 'thermal_80mm')}
                          className="rounded-2xl border border-white/15 bg-[#141311]/80 hover:border-[#D4AF37]/50 px-3 py-2 sm:py-1.5 text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer oneui-press"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#D4AF37]" /> Comanda
                        </button>
                      </Can>

                      {/* Botón Editar con Ícono de Lápiz directamente en la tarjeta */}
                      <Can permission="orders:edit_items">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrderId(order.id);
                            setOpenInEditMode(true);
                          }}
                          className="rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/50 text-[#D4AF37] hover:bg-[#D4AF37]/30 font-semibold px-3 py-2 sm:py-1.5 text-xs inline-flex items-center justify-center gap-1 cursor-pointer oneui-press shadow-sm"
                          title="Editar todos los datos del pedido"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Editar
                        </button>
                      </Can>

                      {/* Botón Eliminar directamente en la tarjeta */}
                      <Can permission="orders:cancel_delete">
                        <button
                          type="button"
                          onClick={() => setOrderToDelete(order)}
                          className="rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 hover:bg-red-500/20 font-semibold px-3 py-2 sm:py-1.5 text-xs inline-flex items-center justify-center gap-1 cursor-pointer oneui-press"
                          title="Eliminar pedido permanentemente"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Eliminar
                        </button>
                      </Can>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOrderId(order.id);
                          setOpenInEditMode(false);
                        }}
                        className="rounded-2xl bg-white/5 border border-white/15 text-[#F7F5F0] hover:bg-white/10 font-semibold px-3 py-2 sm:py-1.5 text-xs inline-flex items-center justify-center gap-1 cursor-pointer oneui-press"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#D4AF37]" /> Administrar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Modal de confirmación para eliminar pedido */}
      {orderToDelete && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-[#1E1C19] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-red-400 font-semibold text-base">
              <Trash2 className="w-5 h-5" />
              <span>¿Eliminar pedido #{orderToDelete.orderCode}?</span>
            </div>
            <p className="text-xs text-[#A69F92] leading-relaxed">
              Esta acción borrará de forma definitiva el pedido de <strong>{orderToDelete.customerName}</strong>,
              sus abonos y bandejas de cocina asociadas.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOrderToDelete(null)}
                className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold cursor-pointer hover:bg-white/5"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteOrder(orderToDelete.id);
                  setOrderToDelete(null);
                }}
                className="rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold px-4 py-2 text-xs cursor-pointer shadow-lg shadow-red-600/30"
              >
                Sí, Eliminar Definitivamente
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedOrder && (
        <OrderDetailDrawer
          order={selectedOrder}
          initialEditMode={openInEditMode}
          onClose={() => {
            setSelectedOrderId(null);
            setOpenInEditMode(false);
          }}
        />
      )}

      {showManualModal && (
        <ManualOrderModal
          isSandboxAccount={Boolean(user?.isSandboxAccount)}
          onClose={() => setShowManualModal(false)}
        />
      )}
    </div>
  );
}
