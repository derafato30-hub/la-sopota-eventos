import { useMemo, useState } from 'react';
import { Download, Wallet, TrendingUp, AlertCircle, CreditCard } from 'lucide-react';
import { formatLempiras } from '@/lib/pricing';
import type { EventType, PaymentMethod } from '@/types/domain';
import { PAYMENT_METHOD_LABELS, useOpsStore } from '../store/opsStore';

const EVENT_LABELS: Record<EventType, string> = {
  seasonal: 'Reuniones Navideñas',
  corporate: 'Corporativos / Catering',
  casual: 'Taqueadas y Pupusas',
  boquitas: 'Boquitas Navideñas',
  custom: 'Personalizados',
};

export function FinanceView() {
  const { orders, payments } = useOpsStore();

  const [dateFrom, setDateFrom] = useState('2026-12-01');
  const [dateTo, setDateTo] = useState('2026-12-31');
  const [includeTestOrders, setIncludeTestOrders] = useState(true);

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

        <button
          type="button"
          onClick={handleExportCsv}
          className="rounded-2xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-bold px-4 py-2.5 text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto oneui-press"
        >
          <Download className="w-4 h-4" />
          Exportar Reporte CSV (Excel)
        </button>
      </div>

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
      <div className="rounded-3xl oneui-glass p-5 space-y-3">
        <h2 className="font-serif text-lg font-semibold">Saldos Pendientes por Cobrar</h2>
        {debtors.length === 0 ? (
          <p className="text-xs text-emerald-400">¡Excelente! Todos los eventos del rango están pagados al 100%.</p>
        ) : (
          <>
            {/* Vista Tarjetas Móvil estilo One UI */}
            <div className="sm:hidden space-y-2.5">
              {debtors.map((d) => (
                <div
                  key={d.id}
                  className="rounded-2xl border border-white/10 bg-[#141311]/75 p-3.5 space-y-2"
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
                    <th className="py-2 text-right">Saldo Pendiente</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 tabular-nums">
                  {debtors.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 pr-3 font-bold text-[#D4AF37]">#{d.orderCode}</td>
                      <td className="py-2.5 pr-3">{d.customerName}</td>
                      <td className="py-2.5 pr-3 text-[#A69F92]">{d.eventDate}</td>
                      <td className="py-2.5 pr-3 text-right">{formatLempiras(d.totalAmount)}</td>
                      <td className="py-2.5 pr-3 text-right text-emerald-400">{formatLempiras(d.paidAmount)}</td>
                      <td className="py-2.5 text-right font-bold text-amber-300">{formatLempiras(d.balanceDue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
