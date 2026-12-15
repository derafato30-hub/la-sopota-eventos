import { formatLempiras, calculateQuoteTotals } from '@/lib/pricing';
import type { OpsQuote } from '../quotes/quotesStore';

export type QuotePdfTheme = 'dark' | 'light';

/**
 * Genera el PDF formal en formato vectorial de alta calidad (Guardar como PDF / Imprimir)
 * en 2 plantillas oficiales:
 *  - 'dark': Elegante Oscuro (#161616 + #D4AF37 — estilo Menú Navideño 2026, ideal para WhatsApp)
 *  - 'light': Limpio Blanco (fiel a "PROPUESTA GASTRONÓMICA — La Sopota Banquetes y Reuniones")
 */
export function exportQuoteToPdf(quote: OpsQuote, theme: QuotePdfTheme) {
  const win = window.open('', '_blank', 'width=900,height=960');
  if (!win) return;

  const totals = calculateQuoteTotals(quote.items, quote.applyIsv, quote.isvRate);

  // Agrupar ítems por sección (I. Menú Principal, II. Complementos, III. Logística...)
  const groups = new Map<string, typeof quote.items>();
  for (const item of quote.items) {
    const key = item.sectionGroup || 'I. Menú Principal';
    const arr = groups.get(key) ?? [];
    arr.push(item);
    groups.set(key, arr);
  }

  const sectionsHtml = Array.from(groups.entries())
    .map(([sectionName, sectionItems]) => {
      const rows = sectionItems
        .map((it) => {
          const lineTotal = totals.itemTotals[it.id] ?? it.quantity * it.unitPriceOverride;
          return `
            <tr>
              <td>
                <div class="item-name">${it.customName}</div>
                ${it.description ? `<div class="item-desc">${it.description}</div>` : ''}
              </td>
              <td class="num">${it.quantity} ${it.pricingUnit}</td>
              <td class="num">${formatLempiras(it.unitPriceOverride, true)}</td>
              <td class="num bold">${formatLempiras(lineTotal, true)}</td>
            </tr>`;
        })
        .join('');

      return `
        <div class="section-block">
          <h3 class="section-heading">${sectionName}</h3>
          <table>
            <thead>
              <tr>
                <th>Descripción</th>
                <th class="num" style="width:18%;">Cantidad</th>
                <th class="num" style="width:18%;">Precio Unit.</th>
                <th class="num" style="width:20%;">Subtotal</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    })
    .join('');

  const isDark = theme === 'dark';

  const css = isDark
    ? `
      @page { size: letter; margin: 14mm; }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { margin: 0; padding: 22px 26px; background: #161616; color: #f4f4f4; font-family: 'Georgia', serif; line-height: 1.5; }
      .header { text-align: center; border-bottom: 1px solid rgba(212,175,55,0.45); padding-bottom: 16px; margin-bottom: 18px; }
      .emblem { display: inline-flex; width: 64px; height: 64px; border-radius: 999px; background: #f29d12; color: #161616; font-weight: bold; align-items: center; justify-content: center; font-size: 20px; border: 2px solid #d4af37; margin-bottom: 8px; }
      .brand { font-size: 24px; letter-spacing: 2px; color: #d4af37; margin: 0; text-transform: uppercase; }
      .doc-sub { font-size: 12px; color: #cccccc; font-family: Arial, sans-serif; margin-top: 4px; letter-spacing: 1px; text-transform: uppercase; }
      .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #1f1d1a; border: 1px solid rgba(212,175,55,0.3); border-radius: 10px; padding: 14px; font-family: Arial, sans-serif; font-size: 12px; margin-bottom: 18px; }
      .meta-label { color: #d4af37; font-size: 10px; text-transform: uppercase; letter-spacing: 0.8px; }
      .meta-val { color: #ffffff; font-weight: bold; margin-top: 2px; }
      .section-block { margin-bottom: 18px; break-inside: avoid; }
      .section-heading { font-size: 15px; color: #d4af37; border-bottom: 1px solid rgba(212,175,55,0.4); padding-bottom: 4px; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 1px; }
      table { width: 100%; border-collapse: collapse; font-family: Arial, sans-serif; font-size: 12px; }
      th { text-align: left; color: #d4af37; font-size: 11px; padding: 7px 6px; border-bottom: 1px solid rgba(212,175,55,0.45); }
      td { padding: 8px 6px; border-bottom: 1px solid #2b2925; vertical-align: top; }
      .item-name { font-weight: bold; color: #ffffff; }
      .item-desc { font-size: 11px; color: #b8b2a6; margin-top: 2px; }
      .num { text-align: right; white-space: nowrap; }
      .bold { font-weight: bold; color: #d4af37; }
      .totals-box { margin-left: auto; width: 290px; background: #1f1d1a; border: 1px solid rgba(212,175,55,0.45); border-radius: 10px; padding: 12px 14px; font-family: Arial, sans-serif; font-size: 12px; break-inside: avoid; }
      .tot-row { display: flex; justify-content: space-between; padding: 4px 0; }
      .tot-grand { border-top: 1px solid rgba(212,175,55,0.45); margin-top: 6px; padding-top: 8px; font-size: 16px; font-weight: bold; color: #d4af37; }
      .terms-box { margin-top: 18px; background: #1f1d1a; border-left: 3px solid #d4af37; padding: 12px 14px; font-family: Arial, sans-serif; font-size: 11px; color: #cccccc; break-inside: avoid; }
      .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid rgba(212,175,55,0.35); display: flex; justify-content: space-between; font-family: Arial, sans-serif; font-size: 10px; color: #a69f92; }
      .footer-right { color: #d4af37; font-weight: bold; letter-spacing: 0.8px; }
    `
    : `
      @page { size: letter; margin: 15mm; }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { margin: 0; padding: 12px 18px; background: #ffffff; color: #1c1917; font-family: 'Georgia', serif; line-height: 1.5; }
      .header { text-align: center; border-bottom: 2px solid #1c1917; padding-bottom: 14px; margin-bottom: 18px; }
      .emblem { display: inline-flex; width: 68px; height: 68px; border-radius: 999px; background: #f8f4ea; color: #1c1917; font-weight: bold; align-items: center; justify-content: center; font-size: 20px; border: 3px solid #1c1917; box-shadow: inset 0 0 0 3px #c5a044; margin-bottom: 8px; }
      .brand { font-size: 22px; letter-spacing: 1.5px; color: #1c1917; margin: 0; text-transform: uppercase; font-family: Arial, sans-serif; font-weight: 800; }
      .doc-sub { font-size: 11px; color: #78716c; font-family: Arial, sans-serif; margin-top: 4px; letter-spacing: 1px; text-transform: uppercase; }
      .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #faf8f3; border: 1px solid #e5dcc5; border-radius: 8px; padding: 14px; font-family: Arial, sans-serif; font-size: 12px; margin-bottom: 18px; }
      .meta-label { color: #8c6d1f; font-size: 10px; text-transform: uppercase; letter-spacing: 0.8px; font-weight: bold; }
      .meta-val { color: #1c1917; font-weight: bold; margin-top: 2px; }
      .section-block { margin-bottom: 18px; break-inside: avoid; }
      .section-heading { font-size: 14px; font-family: Arial, sans-serif; font-weight: 800; color: #1c1917; border-bottom: 1px solid #d4c59e; padding-bottom: 4px; margin: 0 0 8px 0; text-transform: uppercase; }
      table { width: 100%; border-collapse: collapse; font-family: Arial, sans-serif; font-size: 12px; }
      th { text-align: left; background: #f5f0e3; color: #1c1917; font-size: 11px; padding: 8px 6px; border-bottom: 1px solid #d4c59e; }
      td { padding: 8px 6px; border-bottom: 1px solid #ebe7dc; vertical-align: top; }
      .item-name { font-weight: bold; color: #1c1917; }
      .item-desc { font-size: 11px; color: #57534e; margin-top: 2px; }
      .num { text-align: right; white-space: nowrap; }
      .bold { font-weight: bold; color: #1c1917; }
      .totals-box { margin-left: auto; width: 290px; background: #faf8f3; border: 1px solid #d4c59e; border-radius: 8px; padding: 12px 14px; font-family: Arial, sans-serif; font-size: 12px; break-inside: avoid; }
      .tot-row { display: flex; justify-content: space-between; padding: 4px 0; }
      .tot-grand { border-top: 2px solid #1c1917; margin-top: 6px; padding-top: 8px; font-size: 16px; font-weight: 800; color: #1c1917; }
      .terms-box { margin-top: 18px; background: #faf8f3; border: 1px solid #e5dcc5; border-left: 4px solid #c5a044; border-radius: 6px; padding: 12px 14px; font-family: Arial, sans-serif; font-size: 11px; color: #44403c; break-inside: avoid; }
      .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #e5dcc5; display: flex; justify-content: space-between; font-family: Arial, sans-serif; font-size: 10px; color: #78716c; }
      .footer-right { color: #8c6d1f; font-weight: bold; }
    `;

  const html = `<!doctype html>
  <html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>Cotización ${quote.quoteCode} — La Sopota Eventos</title>
    <style>${css}</style>
  </head>
  <body>
    <div class="header">
      <div class="emblem">LS</div>
      <h1 class="brand">${isDark ? 'LA SOPOTA EVENTOS' : 'PROPUESTA GASTRONÓMICA'}</h1>
      <div class="doc-sub">La Sopota Banquetes y Reuniones · Cotización Formal #${quote.quoteCode}</div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="meta-label">Preparado para</div>
        <div class="meta-val">${quote.customerName}${quote.companyName ? ` · ${quote.companyName}` : ''}</div>
        <div style="margin-top:4px;">Tel / WhatsApp: ${quote.customerPhone || '—'}</div>
      </div>
      <div>
        <div class="meta-label">Detalles del Evento</div>
        <div class="meta-val">${quote.eventTitle || 'Evento Personalizado'}</div>
        <div style="margin-top:4px;">
          Fecha: ${quote.eventDate || 'Por definir'}${quote.eventTime ? ` · ${quote.eventTime}` : ''}
          ${quote.guestCount ? ` · ${quote.guestCount} invitados` : ''}
        </div>
      </div>
    </div>

    ${sectionsHtml}

    <div class="totals-box">
      <div class="tot-row"><span>Subtotal:</span><span>${formatLempiras(totals.subtotal, true)}</span></div>
      ${
        quote.applyIsv
          ? `<div class="tot-row"><span>ISV (${Math.round(quote.isvRate * 100)}%):</span><span>${formatLempiras(totals.isvAmount, true)}</span></div>`
          : `<div class="tot-row" style="opacity:0.75;"><span>ISV:</span><span>No aplica / Exento</span></div>`
      }
      <div class="tot-row tot-grand"><span>TOTAL:</span><span>${formatLempiras(totals.totalAmount, true)}</span></div>
    </div>

    <div class="terms-box">
      <strong>Protocolo de Contratación y Condiciones:</strong><br/>
      ${quote.termsNotes || 'Para reservar formalmente la fecha en nuestro calendario de operaciones y garantizar la materia prima se requiere un anticipo al confirmar el servicio.'}
      ${quote.validUntil ? `<br/><strong>Vigencia de esta cotización:</strong> hasta el ${quote.validUntil}.` : ''}
      ${quote.hasCateringMobilization && quote.locationNotes ? `<br/><strong>Servicio en sitio / Lugar:</strong> ${quote.locationNotes}` : ''}
    </div>

    <div class="footer">
      <span>La Sopota Catering · Comayagua · WhatsApp +504 9808-7101</span>
      <span class="footer-right">LA MADRE DE TODAS LAS SOPAS Y EVENTOS</span>
    </div>

    <script>window.onload = function() { setTimeout(function(){ window.print(); }, 250); };</script>
  </body>
  </html>`;

  win.document.write(html);
  win.document.close();
}
