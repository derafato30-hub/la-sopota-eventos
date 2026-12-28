import {
  canonicalizeKdsUnitLabel,
  getCanonicalDishGroupKey,
} from '@/lib/kitchen-batching';
import { formatLempiras } from '@/lib/pricing';
import type { KdsProductionUnit, KdsUnitCategory } from '@/types/domain';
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

interface ProductionCategoryConfig {
  id: string;
  label: string;
  categories: KdsUnitCategory[];
  accentColor: string;
  bgTint: string;
  textColor: string;
  isSpecial?: boolean;
}

const PRODUCTION_CATEGORIES: ProductionCategoryConfig[] = [
  {
    id: 'proteins',
    label: 'CARNES Y AVES',
    categories: ['carne', 'ave'],
    accentColor: '#9E2A3B',
    bgTint: '#FBF2F3',
    textColor: '#8B2635',
  },
  {
    id: 'rice',
    label: 'ARROCES',
    categories: ['arroz'],
    accentColor: '#C27424',
    bgTint: '#FDF6EC',
    textColor: '#9A5714',
  },
  {
    id: 'sides',
    label: 'PAPAS, PURÉS Y VEGETALES',
    categories: ['papa_vegetal'],
    accentColor: '#C95D3A',
    bgTint: '#FDF3EE',
    textColor: '#A34222',
  },
  {
    id: 'salads',
    label: 'ENSALADAS FRESCAS',
    categories: ['ensalada'],
    accentColor: '#16796F',
    bgTint: '#EEF9F7',
    textColor: '#115E56',
  },
  {
    id: 'bakery_extras',
    label: 'PANECILLOS Y BANDEJAS PERSONALES',
    categories: ['extra', 'personal', 'corporativo', 'logistica'],
    accentColor: '#B5841F',
    bgTint: '#FAF5E6',
    textColor: '#8A6212',
  },
  {
    id: 'specials',
    label: 'ESPECIALES (COTIZACIONES Y FUERA DE MENÚ)',
    categories: ['especial'],
    accentColor: '#7C3AED',
    bgTint: '#F5F3FF',
    textColor: '#6D28D9',
    isSpecial: true,
  },
  {
    id: 'boquitas',
    label: 'BOQUITAS Y TORREJAS',
    categories: ['boquita', 'taqueada', 'pupusas'],
    accentColor: '#BE185D',
    bgTint: '#FDF2F8',
    textColor: '#9D174D',
  },
];

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildProductionListHtml(params: {
  dateLabel: string;
  filterLabel: string;
  units: KdsProductionUnit[];
}): string {
  // Tomar unidades pendientes si existen; si todas están listas, mostrar todas las filtradas
  const hasPending = params.units.some((u) => !u.isServed);
  const targetUnits = hasPending ? params.units.filter((u) => !u.isServed) : params.units;
  const totalCount = targetUnits.length;

  const sectionsHtml = PRODUCTION_CATEGORIES.map((cat) => {
    const catUnits = targetUnits.filter((u) => cat.categories.includes(u.category));
    if (catUnits.length === 0) return '';

    // Agrupar por clave canónica (uniendo combos y pedidos normales sin distinción)
    const groupsMap = new Map<
      string,
      {
        label: string;
        count: number;
        clients: Map<string, number>;
        specialClientHeader: string;
      }
    >();

    for (const u of catUnits) {
      const gKey = getCanonicalDishGroupKey(u);
      const cleanLabel = canonicalizeKdsUnitLabel(u.unitLabel);
      let grp = groupsMap.get(gKey);
      if (!grp) {
        grp = {
          label: cleanLabel,
          count: 0,
          clients: new Map<string, number>(),
          specialClientHeader: `${u.customerName.toUpperCase()} · ${u.eventTime}`,
        };
        groupsMap.set(gKey, grp);
      }
      grp.count += 1;
      const clientKey = u.customerName.trim();
      grp.clients.set(clientKey, (grp.clients.get(clientKey) ?? 0) + 1);
    }

    const sortedGroups = Array.from(groupsMap.values()).sort((a, b) =>
      cat.isSpecial
        ? a.specialClientHeader.localeCompare(b.specialClientHeader, 'es')
        : a.label.localeCompare(b.label, 'es'),
    );

    const rowsHtml = sortedGroups
      .map((grp) => {
        const clientsText = Array.from(grp.clients.entries())
          .map(([name, qty]) => `${escapeHtml(name)} (${qty})`)
          .join(', ');

        if (cat.isSpecial) {
          return `
          <tr>
            <td class="col-check"><span class="checkbox"></span></td>
            <td class="col-client-special">${escapeHtml(grp.specialClientHeader)}</td>
            <td class="col-product">${escapeHtml(grp.label)}</td>
            <td class="col-qty">${grp.count}</td>
          </tr>`;
        }

        return `
        <tr>
          <td class="col-check"><span class="checkbox"></span></td>
          <td class="col-product">${escapeHtml(grp.label)}</td>
          <td class="col-clients">${clientsText}</td>
          <td class="col-qty">${grp.count}</td>
        </tr>`;
      })
      .join('');

    const theadHtml = cat.isSpecial
      ? `<tr>
          <th class="col-check">LISTO</th>
          <th style="width:24%;">CLIENTE / HORA</th>
          <th>PRODUCTO / DESCRIPCIÓN</th>
          <th class="col-qty">CANT.</th>
        </tr>`
      : `<tr>
          <th class="col-check">LISTO</th>
          <th style="width:42%;">PRODUCTO / DESCRIPCIÓN</th>
          <th>CLIENTES</th>
          <th class="col-qty">CANT.</th>
        </tr>`;

    return `
      <section class="cat-section">
        <div class="cat-header" style="background:${cat.bgTint};border-left:5px solid ${cat.accentColor};">
          <span class="cat-title" style="color:${cat.textColor};">${cat.label}</span>
          <span class="cat-count" style="color:${cat.textColor};">${catUnits.length} ${hasPending ? 'PENDIENTES' : 'BANDEJAS'}</span>
        </div>
        <table class="prod-table">
          <thead>${theadHtml}</thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </section>
    `;
  })
    .filter(Boolean)
    .join('');

  return `
    <style>
      * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { font-family: 'Segoe UI', Arial, Helvetica, sans-serif; color: #1A1A1A; margin: 0 auto; }
      .prod-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #1A1A1A; padding-bottom: 12px; margin-bottom: 16px; }
      .prod-title { font-size: 24px; font-weight: 800; margin: 0; letter-spacing: -0.02em; color: #111; }
      .prod-sub { font-size: 11px; color: #666; margin: 4px 0 0 0; }
      .total-box { border: 1.5px solid #222; padding: 6px 14px; text-align: right; min-width: 125px; }
      .total-box-label { font-size: 9px; font-weight: 700; letter-spacing: 0.08em; color: #444; text-transform: uppercase; }
      .total-box-num { font-size: 22px; font-weight: 800; color: #111; line-height: 1.15; }
      .cat-section { margin-bottom: 18px; page-break-inside: avoid; }
      .cat-header { display: flex; justify-content: space-between; align-items: center; padding: 7px 12px; margin-bottom: 2px; }
      .cat-title { font-size: 12px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; }
      .cat-count { font-size: 10px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; }
      .prod-table { width: 100%; border-collapse: collapse; margin-top: 0; }
      .prod-table th { font-size: 9.5px; font-weight: 700; color: #444; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 1.5px solid #222; padding: 6px 6px; text-align: left; }
      .prod-table td { font-size: 10.5px; padding: 7px 6px; border-bottom: 1px solid #E2E2E2; vertical-align: middle; }
      .prod-table tbody tr:nth-child(even) { background: #FAFAFA; }
      .col-check { width: 46px; text-align: center !important; white-space: nowrap; }
      .checkbox { display: inline-block; width: 12px; height: 12px; border: 1.4px solid #666; border-radius: 2px; vertical-align: middle; }
      .col-product { font-weight: 500; color: #111; }
      .col-clients { font-size: 10px; color: #555; line-height: 1.35; }
      .col-client-special { font-size: 10px; font-weight: 700; color: #222; }
      .col-qty { width: 48px; text-align: right !important; font-weight: 800; font-size: 12px; color: #111; white-space: nowrap; }
      .prod-footer { margin-top: 18px; padding-top: 8px; border-top: 1px solid #CCC; display: flex; justify-content: space-between; font-size: 9.5px; color: #666; }
    </style>
    <div class="prod-header">
      <div>
        <h1 class="prod-title">Lista de Producción</h1>
        <p class="prod-sub">Control de bandejas y pedidos pendientes por categoría · ${escapeHtml(params.dateLabel)}</p>
      </div>
      <div class="total-box">
        <div class="total-box-label">${hasPending ? 'TOTAL PENDIENTES' : 'TOTAL BANDEJAS'}</div>
        <div class="total-box-num">${totalCount}</div>
      </div>
    </div>
    ${sectionsHtml || '<p style="color:#666;">No hay bandejas pendientes en este filtro.</p>'}
    <div class="prod-footer">
      <span>Lista de Producción — Control de Cocina (La Sopota Eventos)</span>
      <span>${escapeHtml(params.dateLabel)}</span>
    </div>
  `;
}

export function printKdsFilteredSheet(params: {
  dateLabel: string;
  filterLabel: string;
  units: KdsProductionUnit[];
  format: PrintFormat;
  mode?: 'production_list' | 'filtered_sheet';
}) {
  if (params.mode === 'production_list' && params.format === 'letter_a4') {
    const html = buildProductionListHtml(params);
    openPrintWindow(html, `Lista de Producción ${params.dateLabel}`, params.format);
    return;
  }

  const rowsHtml = params.units
    .map(
      (u) => `
      <tr>
        <td>${u.isServed ? '[X]' : '[ ]'}</td>
        <td><strong>${escapeHtml(u.customerName)}</strong><br/><small>#${escapeHtml(u.orderCode)} · ${escapeHtml(u.eventTime)}</small></td>
        <td>${escapeHtml(canonicalizeKdsUnitLabel(u.unitLabel))}${u.trayTotalForItem > 1 ? ` (${u.trayIndex}/${u.trayTotalForItem})` : ''}</td>
      </tr>`,
    )
    .join('');

  const total = params.units.length;
  const served = params.units.filter((u) => u.isServed).length;

  const html = `
    <div style="text-align:center;">
      <h2>LA SOPOTA — HOJA DE COCINA (POR BANDEJAS)</h2>
      <div><strong>Fecha:</strong> ${escapeHtml(params.dateLabel)} · <strong>Filtro:</strong> ${escapeHtml(params.filterLabel)}</div>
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
