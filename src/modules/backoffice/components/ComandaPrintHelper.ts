import { formatLempiras } from '@/lib/pricing';
import type { KdsProductionUnit } from '@/types/domain';
import type { OpsOrder } from '../store/opsStore';

export type PrintFormat = 'thermal_80mm' | 'letter_a4';

function openPrintWindow(html: string, title: string, format: PrintFormat) {
  const win = window.open('', '_blank', 'width=820,height=720');
  if (!win) return;

  const pageCss =
    format === 'thermal_80mm'
      ? `@page { size: 80mm auto; margin: 3mm; } body { width: 74mm; font-family: 'Courier New', monospace; font-size: 11px; line-height: 1.35; color: #000; margin: 0 auto; }`
      : `@page { size: letter; margin: 14mm; } body { font-family: Arial, Helvetica, sans-serif; font-size: 12px; line-height: 1.45; color: #111; max-width: 190mm; margin: 0 auto; }`;

  win.document.write(`<!doctype html>
  <html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <style>
      ${pageCss}
      h1, h2, h3 { margin: 0 0 6px 0; }
      .divider { border-top: 1px dashed #333; margin: 8px 0; }
      .row { display: flex; justify-content: space-between; gap: 8px; }
      .bold { font-weight: bold; }
      .badge { display: inline-block; border: 1px solid #111; padding: 2px 6px; font-size: 10px; font-weight: bold; text-transform: uppercase; }
      ul { padding-left: 16px; margin: 4px 0; }
      table { width: 100%; border-collapse: collapse; margin-top: 8px; }
      th, td { border-bottom: 1px solid #ccc; text-align: left; padding: 5px 4px; }
    </style>
  </head>
  <body>
    ${html}
    <script>window.onload = function() { window.print(); };</script>
  </body>
  </html>`);
  win.document.close();
}

export function printOrderComanda(order: OpsOrder, format: PrintFormat) {
  const itemsHtml = order.items
    .map(
      (it) => `
      <div style="margin-bottom: 8px;">
        <div class="row bold">
          <span>${it.quantity}x ${it.name}</span>
          <span>${formatLempiras(it.lineTotal)}</span>
        </div>
        ${
          it.details.length > 0
            ? `<ul>${it.details.map((d) => `<li>${d}</li>`).join('')}</ul>`
            : ''
        }
      </div>`,
    )
    .join('');

  const html = `
    <div style="text-align:center;">
      <h2>LA SOPOTA EVENTOS</h2>
      <div class="badge">COMANDA DE COCINA</div>
      <div class="bold" style="margin-top:4px;font-size:14px;">#${order.orderCode}</div>
    </div>
    <div class="divider"></div>
    <div><strong>Cliente:</strong> ${order.customerName}</div>
    <div><strong>Tel/WA:</strong> ${order.customerPhone}</div>
    <div><strong>Fecha/Hora:</strong> ${order.eventDate} · ${order.eventTime}</div>
    ${
      order.hasCateringMobilization
        ? `<div><strong>Modalidad:</strong> CON MOVILIZACIÓN / CATERING</div>`
        : `<div><strong>Modalidad:</strong> Recoger en local</div>`
    }
    ${order.locationNotes ? `<div><strong>Lugar:</strong> ${order.locationNotes}</div>` : ''}
    <div class="divider"></div>
    <h3>Detalle a Preparar</h3>
    ${itemsHtml}
    ${order.notes ? `<div class="divider"></div><div><strong>Notas:</strong> ${order.notes}</div>` : ''}
    <div class="divider"></div>
    <div class="row"><span>Total Pedido:</span><span class="bold">${formatLempiras(order.totalAmount)}</span></div>
    <div class="row"><span>Abonado:</span><span>${formatLempiras(order.paidAmount)}</span></div>
    <div class="row bold"><span>Saldo Pendiente:</span><span>${formatLempiras(order.balanceDue)}</span></div>
  `;

  openPrintWindow(html, `Comanda #${order.orderCode}`, format);
}

export function printKdsFilteredSheet(params: {
  dateLabel: string;
  filterLabel: string;
  units: KdsProductionUnit[];
  format: PrintFormat;
}) {
  const rowsHtml = params.units
    .map(
      (u) => `
      <tr>
        <td>${u.isServed ? '[X]' : '[ ]'}</td>
        <td><strong>${u.customerName}</strong><br/><small>#${u.orderCode} · ${u.eventTime}</small></td>
        <td>${u.unitLabel}${u.trayTotalForItem > 1 ? ` (${u.trayIndex}/${u.trayTotalForItem})` : ''}</td>
      </tr>`,
    )
    .join('');

  const total = params.units.length;
  const served = params.units.filter((u) => u.isServed).length;

  const html = `
    <div style="text-align:center;">
      <h2>LA SOPOTA — HOJA DE COCINA (POR BANDEJAS)</h2>
      <div><strong>Fecha:</strong> ${params.dateLabel} · <strong>Filtro:</strong> ${params.filterLabel}</div>
      <div style="margin-top:4px;">Total Bandejas: <strong>${total}</strong> | Listas: <strong>${served}</strong> | Por Servir: <strong>${total - served}</strong></div>
    </div>
    <div class="divider"></div>
    <table>
      <thead>
        <tr><th style="width:36px;">Ok</th><th>Cliente / Hora</th><th>Plato / Bandeja</th></tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;

  openPrintWindow(html, `Hoja Cocina ${params.dateLabel}`, params.format);
}
