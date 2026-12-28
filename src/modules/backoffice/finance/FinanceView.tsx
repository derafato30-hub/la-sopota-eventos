import { type FormEvent, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Wallet,
  TrendingUp,
  AlertCircle,
  CreditCard,
  Plus,
  Search,
  X,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import { formatLempiras } from '@/lib/pricing';
import type { EventType, PaymentMethod } from '@/types/domain';
import { useAuth } from '../auth/AuthContext';
import { Can } from '../auth/Can';
import { PAYMENT_METHOD_LABELS, useOpsStore, type OpsOrder } from '../store/opsStore';

const EVENT_LABELS: Record<EventType, string> = {
  seasonal: 'Reuniones Navideñas',
  corporate: 'Corporativos / Catering',
  casual: 'Taqueadas y Pupusas',
  boquitas: 'Boquitas Navideñas',
  custom: 'Personalizados',
};

export function FinanceView() {
  const { orders, payments, recordPayment, voidPayment } = useOpsStore();
  const { user } = useAuth();

  const [dateFrom, setDateFrom] = useState('2026-12-01');
  const [dateTo, setDateTo] = useState('2026-12-31');
  const [includeTestOrders, setIncludeTestOrders] = useState(true);
  const [debtorSearch, setDebtorSearch] = useState('');

  // Modal de abono rápido directo desde Finanzas
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('transferencia_bac');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payToast, setPayToast] = useState<string | null>(null);

  const visibleOrders = useMemo(
    () =>
      orders.filter((o) => {
        if (!includeTestOrders && o.isTestOrder) return false;
        if (o.status === 'denied' || o.status === 'cancelled') return false;
        return true;
      }),
    [orders, includeTestOrders],
  );

  const visibleOrderMap = useMemo(
    () => new Map(visibleOrders.map((o) => [o.id, o])),
    [visibleOrders],
  );

  // Flujo de Caja Real: pagos NO anulados cuya fecha de pago cae en el rango
  const paymentsInRange = useMemo(() => {
    return payments.filter((p) => {
      if (p.isVoided) return false;
      if (!visibleOrderMap.has(p.orderId)) return false;
      const day = p.paidAt.slice(0, 10);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      return true;
    });
  }, [payments, visibleOrderMap, dateFrom, dateTo]);

  // Ventas comprometidas por fecha del evento en el rango
  const ordersInRange = useMemo(() => {
    return visibleOrders.filter((o) => {
      if (dateFrom && o.eventDate < dateFrom) return false;
      if (dateTo && o.eventDate > dateTo) return false;
      return true;
    });
  }, [visibleOrders, dateFrom, dateTo]);

  const cashFlowTotal = paymentsInRange.reduce((s, p) => s + p.amount, 0);
  const committedSales = ordersInRange.reduce((s, o) => s + o.totalAmount, 0);
  const accountsReceivable = ordersInRange.reduce((s, o) => s + o.balanceDue, 0);

  // Desglose por método de pago
  const byMethod = useMemo(() => {
    const map = new Map<PaymentMethod, number>();
    for (const p of paymentsInRange) {
      map.set(p.method, (map.get(p.method) ?? 0) + p.amount);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [paymentsInRange]);

  // Desglose por línea de negocio
  const byEventType = useMemo(() => {
    const map = new Map<EventType, { total: number; count: number }>();
    for (const o of ordersInRange) {
      const cur = map.get(o.eventType) ?? { total: 0, count: 0 };
      cur.total += o.totalAmount;
      cur.count += 1;
      map.set(o.eventType, cur);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total);
  }, [ordersInRange]);

  const debtors = ordersInRange.filter((o) => o.balanceDue > 0);
  const allPendingOrders = useMemo(
    () =>
      visibleOrders
        .filter((o) => o.balanceDue > 0)
        .sort((a, b) => a.eventDate.localeCompare(b.eventDate)),
    [visibleOrders],
  );

  const filteredDebtors = useMemo(() => {
    const q = debtorSearch.trim().toLowerCase();
    if (!q) return debtors;
    return debtors.filter(
      (d) =>
        d.customerName.toLowerCase().includes(q) ||
        d.orderCode.toLowerCase().includes(q),
    );
  }, [debtors, debtorSearch]);

  const selectedOrderForPay: OpsOrder | undefined = useMemo(
    () => allPendingOrders.find((o) => o.id === selectedOrderId) ?? allPendingOrders[0],
    [allPendingOrders, selectedOrderId],
  );

  const openQuickPayModal = (order?: OpsOrder) => {
    const target = order ?? allPendingOrders[0];
    if (!target) return;
    setSelectedOrderId(target.id);
    setPayAmount(String(target.balanceDue));
    setPayMethod('transferencia_bac');
    setPayRef('');
    setPayNotes('');
    setPayModalOpen(true);
  };

  const handleQuickPaySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrderForPay) return;
    const num = Number(payAmount);
    if (Number.isNaN(num) || num <= 0) return;

    recordPayment(selectedOrderForPay.id, {
      amount: num,
      method: payMethod,
      referenceNumber: payRef.trim(),
      paidAt: new Date().toISOString(),
      notes: payNotes.trim(),
      recordedByName: user?.fullName ?? 'Administrador',
    });

    setPayModalOpen(false);
    setPayToast(
      `Abono de ${formatLempiras(num)} registrado a ${selectedOrderForPay.customerName} (#${selectedOrderForPay.orderCode}).`,
    );
    window.setTimeout(() => setPayToast(null), 4500);
  };

  const handleVoidFromFinance = (paymentId: string, customerName: string) => {
    const reason = window.prompt(`Motivo para anular este pago de ${customerName}:`, 'Error de digitación');
    if (reason === null) return;
    voidPayment(paymentId, reason.trim() || 'Anulado desde Finanzas');
  };

  const handleExportCsv = () => {
    const header = ['Fecha Pago', 'Codigo Pedido', 'Cliente', 'Metodo Pago', 'Referencia', 'Monto (L.)', 'Notas'];
    const rows = paymentsInRange.map((p) => {
      const ord = visibleOrderMap.get(p.orderId);
      return [
        p.paidAt.slice(0, 10),
        ord?.orderCode ?? '',
        `"${(ord?.customerName ?? '').replace(/"/g, '""')}"`,
        PAYMENT_METHOD_LABELS[p.method],
        p.referenceNumber ?? '',
        p.amount.toFixed(2),
        `"${(p.notes ?? '').replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-finanzas-lasopota_${dateFrom}_a_${dateTo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 oneui-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-xl sm:text-2xl font-semibold">Finanzas y Reportes por Fechas</h1>
          <p className="text-xs text-[#A69F92] mt-0.5">
            Flujo de caja real por método de pago, ventas comprometidas y saldos por cobrar.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <Can permission="finance:record_payment">
            <button
              type="button"
              disabled={allPendingOrders.length === 0}
              onClick={() => openQuickPayModal()}
              className="rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#141311] font-extrabold px-4 py-2.5 text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto oneui-press shadow-lg shadow-emerald-500/20"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              Registrar Abono
            </button>
          </Can>

          <button
            type="button"
            onClick={handleExportCsv}
            className="rounded-2xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-bold px-4 py-2.5 text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto oneui-press"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
        </div>
      </div>

      {payToast && (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs sm:text-sm text-emerald-200 flex items-center justify-between gap-3 oneui-enter">
          <span className="inline-flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            {payToast}
          </span>
          <button
            type="button"
            onClick={() => setPayToast(null)}
            className="text-emerald-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Selector de rango de fechas */}
      <div className="rounded-3xl oneui-glass p-4 sm:p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-end gap-3 w-full lg:w-auto">
          <div>
            <label className="block text-[11px] text-[#A69F92] mb-1">Desde</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-2xl bg-[#141311]/80 border border-white/15 px-3 py-2.5 text-xs focus:border-[#D4AF37] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#A69F92] mb-1">Hasta</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-2xl bg-[#141311]/80 border border-white/15 px-3 py-2.5 text-xs focus:border-[#D4AF37] focus:outline-none"
            />
          </div>
          <div className="col-span-2 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setDateFrom('2026-12-01');
                setDateTo('2026-12-31');
              }}
              className="flex-1 sm:flex-initial rounded-2xl border border-white/15 bg-[#141311]/80 hover:border-[#D4AF37] px-3.5 py-2.5 text-xs font-semibold cursor-pointer oneui-press"
            >
              Dic 2026
            </button>
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
              }}
              className="flex-1 sm:flex-initial rounded-2xl border border-white/15 bg-[#141311]/80 hover:border-[#D4AF37] px-3.5 py-2.5 text-xs font-semibold cursor-pointer oneui-press"
            >
              Todo el historial
            </button>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#A69F92] cursor-pointer">
          <input
            type="checkbox"
            checked={includeTestOrders}
            onChange={(e) => setIncludeTestOrders(e.target.checked)}
            className="accent-[#D4AF37] w-4 h-4"
          />
          Incluir pedidos de prueba (Sandbox)
        </label>
      </div>

      {/* KPIs Financieros */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-3xl oneui-glass border-emerald-500/25 p-5 oneui-press">
          <div className="flex items-center justify-between text-xs text-[#A69F92]">
            <span>Cobrado en el Período (Caja Real)</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-400 tabular-nums mt-2">
            {formatLempiras(cashFlowTotal)}
          </p>
          <p className="text-[11px] text-[#A69F92] mt-1">
            {paymentsInRange.length} abono(s) registrado(s)
          </p>
        </div>

        <div className="rounded-3xl oneui-glass-gold p-5 oneui-press">
          <div className="flex items-center justify-between text-xs text-[#A69F92]">
            <span>Ventas Comprometidas (Eventos)</span>
            <TrendingUp className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-2xl font-extrabold text-[#F7F5F0] tabular-nums mt-2">
            {formatLempiras(committedSales)}
          </p>
          <p className="text-[11px] text-[#A69F92] mt-1">
            {ordersInRange.length} evento(s) en el rango
          </p>
        </div>

        <div className="rounded-3xl oneui-glass border-amber-500/25 p-5 oneui-press">
          <div className="flex items-center justify-between text-xs text-[#A69F92]">
            <span>Cuentas por Cobrar (Saldos)</span>
            <AlertCircle className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-extrabold text-amber-300 tabular-nums mt-2">
            {formatLempiras(accountsReceivable)}
          </p>
          <p className="text-[11px] text-[#A69F92] mt-1">
            {debtors.length} cliente(s) con saldo pendiente
          </p>
        </div>
      </div>

      {/* Desgloses lado a lado */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-3xl oneui-glass p-5 space-y-3">
          <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#D4AF37]" />
            Cobros por Método de Pago
          </h2>
          {byMethod.length === 0 ? (
            <p className="text-xs text-[#A69F92]">Sin cobros registrados en este rango.</p>
          ) : (
            byMethod.map(([method, sum]) => {
              const pct = cashFlowTotal > 0 ? Math.round((sum / cashFlowTotal) * 100) : 0;
              return (
                <div key={method} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>{PAYMENT_METHOD_LABELS[method]}</span>
                    <span className="font-bold text-[#D4AF37] tabular-nums">
                      {formatLempiras(sum)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-[#D4AF37]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="rounded-3xl oneui-glass p-5 space-y-3">
          <h2 className="font-serif text-lg font-semibold">Ventas por Línea de Eventos</h2>
          {byEventType.length === 0 ? (
            <p className="text-xs text-[#A69F92]">Sin eventos en este rango.</p>
          ) : (
            byEventType.map(([type, info]) => {
              const pct = committedSales > 0 ? Math.round((info.total / committedSales) * 100) : 0;
              return (
                <div key={type} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>
                      {EVENT_LABELS[type]}{' '}
                      <span className="text-[#A69F92]">({info.count} eventos)</span>
                    </span>
                    <span className="font-bold text-emerald-400 tabular-nums">
                      {formatLempiras(info.total)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-emerald-400" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Cuentas por Cobrar */}
      <div className="rounded-3xl oneui-glass p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h2 className="font-serif text-lg font-semibold">Saldos Pendientes por Cobrar</h2>
            <p className="text-[11px] text-[#A69F92]">
              Toca <strong className="text-emerald-400">Abonar</strong> en cualquier cliente para registrar su pago al instante sin editar el pedido.
            </p>
          </div>
          {debtors.length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#A69F92] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={debtorSearch}
                onChange={(e) => setDebtorSearch(e.target.value)}
                placeholder="Buscar cliente o #LSP..."
                className="w-full rounded-2xl bg-[#141311]/85 border border-white/15 pl-8 pr-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          )}
        </div>

        {debtors.length === 0 ? (
          <p className="text-xs text-emerald-400">¡Excelente! Todos los eventos del rango están pagados al 100%.</p>
        ) : filteredDebtors.length === 0 ? (
          <p className="text-xs text-[#A69F92]">No se encontraron clientes con ese criterio.</p>
        ) : (
          <>
            {/* Vista Tarjetas Móvil estilo One UI */}
            <div className="sm:hidden space-y-2.5">
              {filteredDebtors.map((d) => (
                <div
                  key={d.id}
                  className="rounded-2xl border border-white/10 bg-[#141311]/75 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#D4AF37] tabular-nums">
                      #{d.orderCode}
                    </span>
                    <span className="text-[11px] text-[#A69F92] tabular-nums">{d.eventDate}</span>
                  </div>
                  <p className="font-semibold text-sm text-[#F7F5F0]">{d.customerName}</p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-[11px] tabular-nums">
                    <div>
                      <span className="block text-[#A69F92]">Total</span>
                      <span className="font-semibold">{formatLempiras(d.totalAmount)}</span>
                    </div>
                    <div>
                      <span className="block text-[#A69F92]">Abonado</span>
                      <span className="font-semibold text-emerald-400">{formatLempiras(d.paidAmount)}</span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[#A69F92]">Pendiente</span>
                      <span className="font-extrabold text-amber-300">{formatLempiras(d.balanceDue)}</span>
                    </div>
                  </div>
                  <Can permission="finance:record_payment">
                    <button
                      type="button"
                      onClick={() => openQuickPayModal(d)}
                      className="w-full rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-bold py-2 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer oneui-press"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Registrar Abono
                    </button>
                  </Can>
                </div>
              ))}
            </div>

            {/* Vista Tabla Desktop */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[#A69F92] border-b border-white/10">
                  <tr>
                    <th className="py-2 pr-3">Código</th>
                    <th className="py-2 pr-3">Cliente</th>
                    <th className="py-2 pr-3">Fecha Evento</th>
                    <th className="py-2 pr-3 text-right">Total</th>
                    <th className="py-2 pr-3 text-right">Abonado</th>
                    <th className="py-2 pr-3 text-right">Saldo Pendiente</th>
                    <th className="py-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 tabular-nums">
                  {filteredDebtors.map((d) => (
                    <tr key={d.id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-3 font-bold text-[#D4AF37]">#{d.orderCode}</td>
                      <td className="py-2.5 pr-3 font-medium">{d.customerName}</td>
                      <td className="py-2.5 pr-3 text-[#A69F92]">{d.eventDate}</td>
                      <td className="py-2.5 pr-3 text-right">{formatLempiras(d.totalAmount)}</td>
                      <td className="py-2.5 pr-3 text-right text-emerald-400">{formatLempiras(d.paidAmount)}</td>
                      <td className="py-2.5 pr-3 text-right font-bold text-amber-300">{formatLempiras(d.balanceDue)}</td>
                      <td className="py-2.5 text-right">
                        <Can permission="finance:record_payment">
                          <button
                            type="button"
                            onClick={() => openQuickPayModal(d)}
                            className="rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-bold px-3 py-1.5 text-[11px] inline-flex items-center gap-1 cursor-pointer oneui-press"
                          >
                            <Plus className="w-3 h-3" />
                            Abonar
                          </button>
                        </Can>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Historial de Abonos Recientes en el Período */}
      <div className="rounded-3xl oneui-glass p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold">Historial de Cobros del Período</h2>
          <span className="text-xs text-[#A69F92] tabular-nums">
            {paymentsInRange.length} movimiento(s)
          </span>
        </div>

        {paymentsInRange.length === 0 ? (
          <p className="text-xs text-[#A69F92]">No hay abonos registrados en este rango de fechas.</p>
        ) : (
          <div className="space-y-2">
            {[...paymentsInRange]
              .sort((a, b) => b.paidAt.localeCompare(a.paidAt))
              .slice(0, 20)
              .map((p) => {
                const ord = visibleOrderMap.get(p.orderId);
                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-white/10 bg-[#141311]/70 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#D4AF37] tabular-nums">
                          #{ord?.orderCode ?? '---'}
                        </span>
                        <span className="font-semibold text-[#F7F5F0] truncate">
                          {ord?.customerName ?? 'Cliente'}
                        </span>
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-[#A69F92]">
                          {PAYMENT_METHOD_LABELS[p.method]}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#A69F92] truncate">
                        {p.paidAt.slice(0, 10)}
                        {p.referenceNumber ? ` · Ref: ${p.referenceNumber}` : ''}
                        {p.notes ? ` · ${p.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="font-extrabold text-emerald-400 tabular-nums text-sm">
                        +{formatLempiras(p.amount)}
                      </span>
                      <Can permission="finance:void_payment">
                        <button
                          type="button"
                          onClick={() => handleVoidFromFinance(p.id, ord?.customerName ?? 'cliente')}
                          title="Anular cobro"
                          className="rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-300 px-2.5 py-1 text-[11px] inline-flex items-center gap-1 cursor-pointer oneui-press"
                        >
                          <Ban className="w-3 h-3" />
                          Anular
                        </button>
                      </Can>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Modal Rápido de Abono (Portal sobre document.body) */}
      {payModalOpen &&
        selectedOrderForPay &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#161411] border border-[#D4AF37]/45 shadow-2xl overflow-hidden oneui-enter">
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#D4AF37] font-bold">
                    Cobro Rápido desde Finanzas
                  </p>
                  <h3 className="font-serif text-lg font-semibold">Registrar Abono</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPayModalOpen(false)}
                  className="p-2 rounded-2xl bg-white/5 hover:bg-white/15 text-[#A69F92] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleQuickPaySubmit} className="p-5 space-y-4">
                <div>
                  <label className="block text-[11px] text-[#A69F92] mb-1">
                    Cliente / Pedido con Saldo Pendiente
                  </label>
                  <select
                    value={selectedOrderForPay.id}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedOrderId(nextId);
                      const found = allPendingOrders.find((o) => o.id === nextId);
                      if (found) setPayAmount(String(found.balanceDue));
                    }}
                    className="w-full rounded-2xl bg-[#1E1C19] border border-white/15 px-3 py-2.5 text-xs sm:text-sm focus:border-[#D4AF37] focus:outline-none"
                  >
                    {allPendingOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.customerName} (#{o.orderCode}) · Saldo {formatLempiras(o.balanceDue)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Resumen de cuenta del pedido seleccionado */}
                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#1E1C19] border border-white/10 p-3 text-xs tabular-nums">
                  <div>
                    <span className="block text-[10px] text-[#A69F92]">Total</span>
                    <span className="font-bold">{formatLempiras(selectedOrderForPay.totalAmount)}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#A69F92]">Abonado</span>
                    <span className="font-bold text-emerald-400">
                      {formatLempiras(selectedOrderForPay.paidAmount)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] text-[#A69F92]">Pendiente</span>
                    <span className="font-extrabold text-amber-300">
                      {formatLempiras(selectedOrderForPay.balanceDue)}
                    </span>
                  </div>
                </div>

                {/* Botones rápidos de monto */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPayAmount(String(Math.round((selectedOrderForPay.balanceDue / 2) * 100) / 100))
                    }
                    className="rounded-xl border border-white/15 bg-white/5 hover:border-[#D4AF37] px-3 py-1.5 text-[11px] font-semibold cursor-pointer oneui-press"
                  >
                    50% del saldo ({formatLempiras(selectedOrderForPay.balanceDue / 2)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayAmount(String(selectedOrderForPay.balanceDue))}
                    className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 px-3 py-1.5 text-[11px] font-bold cursor-pointer oneui-press"
                  >
                    Liquidar 100% ({formatLempiras(selectedOrderForPay.balanceDue)})
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#A69F92] mb-1">Monto (L.) *</label>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      required
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="w-full rounded-2xl bg-[#1E1C19] border border-white/15 px-3 py-2.5 text-sm font-bold tabular-nums focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#A69F92] mb-1">Método de Pago *</label>
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                      className="w-full rounded-2xl bg-[#1E1C19] border border-white/15 px-3 py-2.5 text-xs focus:border-[#D4AF37] focus:outline-none"
                    >
                      {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="No. comprobante (opc.)"
                    className="rounded-2xl bg-[#1E1C19] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Concepto o nota (opc.)"
                    className="rounded-2xl bg-[#1E1C19] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div className="flex gap-2 justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setPayModalOpen(false)}
                    className="rounded-2xl border border-white/15 px-4 py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-[#141311] font-extrabold px-5 py-2.5 text-xs sm:text-sm cursor-pointer oneui-press"
                  >
                    Guardar Abono
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
