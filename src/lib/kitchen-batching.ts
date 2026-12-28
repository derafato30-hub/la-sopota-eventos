import type { KdsProductionUnit, KdsTraySummaryCard, KdsUnitCategory } from '@/types/domain';

export interface ExplodeComboParams {
  orderId: string;
  orderCode: string;
  customerName: string;
  eventDate: string;
  eventTime: string;
  comboSku: string;
  servingsPax: number; // 5, 10, 15, 20
  quantity: number;
  combo20TrayLabel?: string;
  selectedProteins?: Array<{ key: string; name: string; count: number; category?: KdsUnitCategory }>;
  selectedSides: Array<{ key: string; name: string; category: KdsUnitCategory }>;
}

const DEFAULT_COMBO_20_LABEL = '1 bandeja de 20 personas / 2 bandejas de 10 personas';

function slugifyKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function getTrayLabelForPax(servingsPax: number, combo20TrayLabel?: string): string {
  if (servingsPax === 20) {
    return combo20TrayLabel ?? DEFAULT_COMBO_20_LABEL;
  }
  return `Bandeja ${servingsPax} personas`;
}

/**
 * Explota un Combo Familiar Navideño en sus bandejas/unidades físicas individuales
 * para el tablero KDS por bandejas (estilo sistema principal de La Sopota).
 */
export function explodeChristmasComboToKdsUnits(params: ExplodeComboParams): KdsProductionUnit[] {
  const units: KdsProductionUnit[] = [];
  const traySizeLabel = getTrayLabelForPax(params.servingsPax, params.combo20TrayLabel);
  let seq = 1;

  const pushMultiple = (
    unitKey: string,
    unitLabel: string,
    sizeLabel: string,
    category: KdsUnitCategory,
    totalCount: number,
  ) => {
    for (let i = 1; i <= totalCount; i += 1) {
      units.push({
        id: `${params.orderId}-${seq++}`,
        orderId: params.orderId,
        orderCode: params.orderCode,
        customerName: params.customerName,
        eventDate: params.eventDate,
        eventTime: params.eventTime,
        unitKey,
        unitLabel: canonicalizeKdsUnitLabel(unitLabel),
        traySizeLabel: sizeLabel,
        category,
        trayIndex: i,
        trayTotalForItem: totalCount,
        isServed: false,
      });
    }
  };

  // 1) Proteínas fijas según SKU oficial del Menú Navideño 2026
  const qty = Math.max(1, params.quantity);
  const hasSelectedProteins = (params.selectedProteins?.length ?? 0) > 0;
  switch (params.comboSku) {
    case 'NAV-CMB5-NOCHEBUENA':
      if (!hasSelectedProteins) {
        pushMultiple('pollo_tradicional__4_6lb', 'Pollo horneado tradicional (4 a 6 libras)', 'Unidad 4-6 lbs', 'ave', qty);
      }
      break;
    case 'NAV-CMB5-TRADICION':
      pushMultiple('pierna_horneada__5lb', 'Pierna horneada (Bandeja 5 libras)', 'Bandeja 5 libras', 'carne', qty);
      break;
    case 'NAV-CMB5-DUOFESTIVO':
      pushMultiple('pierna_horneada__5lb', 'Pierna horneada (Bandeja 5 libras)', 'Bandeja 5 libras', 'carne', qty);
      pushMultiple('pollo_tradicional__4_6lb', 'Pollo horneado tradicional (4 a 6 libras)', 'Unidad 4-6 lbs', 'ave', qty);
      break;
    case 'NAV-CMB10-GRANMESA':
      pushMultiple('pierna_horneada__5lb', 'Pierna horneada (Bandeja 5 libras)', 'Bandeja 5 libras', 'carne', qty);
      pushMultiple('pollo_grande__6_8lb', 'Pollo horneado tradicional Grande (6 a 8 libras)', 'Unidad 6-8 lbs', 'ave', qty);
      break;
    case 'NAV-CMB15-BANQUETE':
      pushMultiple('pollo_grande__6_8lb', 'Pollo horneado tradicional Grande (6 a 8 libras)', 'Unidad 6-8 lbs', 'ave', qty);
      break;
    case 'NAV-CMB20-FINANIO':
      pushMultiple('pollo_grande__6_8lb', 'Pollo horneado tradicional Grande (6 a 8 libras)', 'Unidad 6-8 lbs', 'ave', qty * 2);
      break;
    default:
      break;
  }

  // 2) Proteínas elegibles / mezclables (Nochebuena, El Buen Gusto, Banquete 15, Fiesta 20)
  for (const protein of params.selectedProteins ?? []) {
    const count = protein.count * qty;
    const isAve = protein.key.includes('pollo');
    pushMultiple(
      `${slugifyKey(protein.key)}__${isAve ? '4_6lb' : '5lb'}`,
      isAve ? protein.name : `${protein.name} (Bandeja 5 libras)`,
      isAve ? 'Unidad 4-6 lbs' : 'Bandeja 5 libras',
      protein.category ?? (isAve ? 'ave' : 'carne'),
      count,
    );
  }

  // 3) 3 Guarniciones elegidas -> por bandeja exacta según tamaño del combo
  for (const side of params.selectedSides) {
    const key = `${slugifyKey(side.key)}__${params.servingsPax}pax`;
    pushMultiple(key, `${side.name} (${traySizeLabel})`, traySizeLabel, side.category, qty);
  }

  // 4) Pack de panecillos del combo
  const panecillosPackSize = params.servingsPax;
  pushMultiple(
    `panecillos__pack_${panecillosPackSize}`,
    `Pack ${panecillosPackSize} Panecillos`,
    `Bolsa ${panecillosPackSize} uds`,
    'extra',
    qty,
  );

  return units;
}

/**
 * Normaliza etiquetas de platillos para que combos y pedidos individuales
 * se agrupen como un solo producto sin distinción ni etiqueta "(COMBO)".
 */
export function canonicalizeKdsUnitLabel(label: string): string {
  let clean = label
    .replace(/\(\s*COMBO\s*\)/gi, '')
    .replace(/\(\s*\+\s*L\.?\s*\d+(?:\.\d+)?\s*\)/gi, '')
    .replace(/\(\s*Bandeja\s*5\s*lbs?\s*\)/gi, '(Bandeja 5 libras)')
    .replace(/\(\s*5\s*lbs?\s*\)/gi, '(5 libras)')
    .replace(/\(\s*5\s*libras\s*\)\s*\(\s*Bandeja\s*5\s*libras\s*\)/gi, '(Bandeja 5 libras)')
    .replace(/\(\s*4\s*(?:a|[–-])\s*6\s*(?:lbs?|libras)\s*\)/gi, '(4 a 6 libras)')
    .replace(/\(\s*6\s*(?:a|[–-])\s*8\s*(?:lbs?|libras)\s*\)/gi, '(6 a 8 libras)')
    .replace(/\(\s*Bandeja\s*(\d+)\s*personas\s*\)/gi, '($1 personas)')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (/^Pollo\s+horneado(?:\s+tradicional)?(?:\s*\(4\s*a\s*6\s*libras\))?$/i.test(clean)) {
    clean = 'Pollo horneado tradicional (4 a 6 libras)';
  } else if (/^Pollo\s+(?:horneado\s+(?:tradicional\s+)?)?relleno(?:\s*\(4\s*a\s*6\s*libras\))?$/i.test(clean)) {
    clean = 'Pollo horneado tradicional relleno (4 a 6 libras)';
  } else if (/^Pollo\s+horneado(?:\s+tradicional)?\s+Grande(?:\s*\(6\s*a\s*8\s*libras\))?$/i.test(clean)) {
    clean = 'Pollo horneado tradicional Grande (6 a 8 libras)';
  } else if (/^Pollo\s+(?:horneado\s+(?:tradicional\s+)?)?relleno\s+Grande(?:\s*\(6\s*a\s*8\s*libras\))?$/i.test(clean)) {
    clean = 'Pollo horneado tradicional relleno Grande (6 a 8 libras)';
  }

  return clean;
}

export function getCanonicalDishGroupKey(
  unit: Pick<KdsProductionUnit, 'unitKey' | 'unitLabel' | 'category'>,
): string {
  if (unit.category === 'especial') {
    return unit.unitKey;
  }
  return `canon__${slugifyKey(canonicalizeKdsUnitLabel(unit.unitLabel))}`;
}

/**
 * Construye la barra inferior "Resumen Total a Cocinar (Por Bandeja)"
 * agrupando por producto canónico (uniendo combos y pedidos normales) con Total, Listos y Faltan.
 */
export function buildKdsTraySummary(units: KdsProductionUnit[]): KdsTraySummaryCard[] {
  const map = new Map<string, KdsTraySummaryCard>();

  for (const u of units) {
    const groupKey = getCanonicalDishGroupKey(u);
    const cleanLabel = canonicalizeKdsUnitLabel(u.unitLabel);
    const existing = map.get(groupKey);
    if (!existing) {
      map.set(groupKey, {
        unitKey: u.unitKey,
        unitLabel: cleanLabel,
        traySizeLabel: u.traySizeLabel,
        category: u.category,
        total: 1,
        served: u.isServed ? 1 : 0,
        pending: u.isServed ? 0 : 1,
        isAllDone: u.isServed,
      });
    } else {
      existing.total += 1;
      if (u.isServed) {
        existing.served += 1;
      } else {
        existing.pending += 1;
      }
      existing.isAllDone = existing.pending === 0;
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    // Pendientes primero, luego alfabético
    if (a.isAllDone !== b.isAllDone) return a.isAllDone ? 1 : -1;
    return a.unitLabel.localeCompare(b.unitLabel, 'es');
  });
}
