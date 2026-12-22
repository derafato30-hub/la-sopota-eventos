import type { QuoteLineItem, SelectedComboOption } from '@/types/domain';

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatLempiras(amount: number, showDecimals = false): string {
  const formatted = new Intl.NumberFormat('es-HN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 2,
  }).format(roundMoney(amount));
  return `L. ${formatted}`;
}

export interface ComboPricingInput {
  basePrice: number;
  servingsPax: number; // 5, 10, 15, 20
  selectedOptions: SelectedComboOption[];
  quantity?: number;
}

export interface ComboPricingResult {
  unitBasePrice: number;
  premiumOptionCount: number;
  unitSurchargeTotal: number;
  unitFinalPrice: number;
  lineTotal: number;
  optionBreakdown: Array<{
    optionKey: string;
    name: string;
    isPremium: boolean;
    surcharge: number;
  }>;
}

/**
 * Fórmula oficial del Menú Navideño 2026:
 * Recargo Premium = (servingsPax / 5) * surchargePer5Pax (L. 50) por cada guarnición Premium elegida.
 */
export function calculateComboPricing(input: ComboPricingInput): ComboPricingResult {
  const qty = Math.max(1, input.quantity ?? 1);
  const multiplier = input.servingsPax / 5;

  let unitSurchargeTotal = 0;
  let premiumOptionCount = 0;

  const optionBreakdown = input.selectedOptions.map((opt) => {
    const surcharge = opt.isPremium ? roundMoney(multiplier * opt.surchargePer5Pax) : 0;
    if (opt.isPremium) {
      premiumOptionCount += 1;
      unitSurchargeTotal = roundMoney(unitSurchargeTotal + surcharge);
    }
    return {
      optionKey: opt.optionKey,
      name: opt.name,
      isPremium: opt.isPremium,
      surcharge,
    };
  });

  const unitFinalPrice = roundMoney(input.basePrice + unitSurchargeTotal);
  const lineTotal = roundMoney(unitFinalPrice * qty);

  return {
    unitBasePrice: roundMoney(input.basePrice),
    premiumOptionCount,
    unitSurchargeTotal,
    unitFinalPrice,
    lineTotal,
    optionBreakdown,
  };
}

export interface CorporateEventPricingInput {
  guestCount: number;
  minGuests?: number;
  proteinPricePerGuest: number;
  complementsPerGuest: Array<{ name: string; pricePerGuest: number }>;
  logisticsPerEvent: Array<{ name: string; price: number }>;
  boquitasTotal?: number;
  applyIsv?: boolean;
  isvRate?: number;
}

export interface CorporateEventPricingResult {
  isValidMinimum: boolean;
  missingGuests: number;
  perGuestTotal: number;
  foodSubtotal: number;
  logisticsSubtotal: number;
  boquitasSubtotal: number;
  subtotal: number;
  isvAmount: number;
  grandTotal: number;
}

export function calculateCorporateEventPricing(
  input: CorporateEventPricingInput,
): CorporateEventPricingResult {
  const minGuests = input.minGuests ?? 15;
  const guests = Math.max(0, Math.floor(input.guestCount));
  const isValidMinimum = guests >= minGuests;
  const missingGuests = Math.max(0, minGuests - guests);

  const complementsSumPerGuest = input.complementsPerGuest.reduce(
    (sum, item) => sum + item.pricePerGuest,
    0,
  );
  const perGuestTotal = roundMoney(input.proteinPricePerGuest + complementsSumPerGuest);
  const foodSubtotal = roundMoney(perGuestTotal * guests);
  const logisticsSubtotal = roundMoney(
    input.logisticsPerEvent.reduce((sum, item) => sum + item.price, 0),
  );
  const boquitasSubtotal = roundMoney(input.boquitasTotal ?? 0);

  const subtotal = roundMoney(foodSubtotal + logisticsSubtotal + boquitasSubtotal);
  const isvRate = input.isvRate ?? 0.15;
  const isvAmount = input.applyIsv ? roundMoney(subtotal * isvRate) : 0;
  const grandTotal = roundMoney(subtotal + isvAmount);

  return {
    isValidMinimum,
    missingGuests,
    perGuestTotal,
    foodSubtotal,
    logisticsSubtotal,
    boquitasSubtotal,
    subtotal,
    isvAmount,
    grandTotal,
  };
}

export interface CasualModalityEvaluation {
  totalPlates: number;
  onsiteThreshold: number;
  canPrepareOnsite: boolean;
  platesRemainingForOnsite: number;
  defaultModality: 'pickup_trays' | 'onsite_event';
}

/**
 * Regla de Eventos Casuales (Taqueadas y Pupusas):
 * < 25 platos -> Recoger en casa en bandejas.
 * >= 25 platos -> Habilita preparación en lugar del evento (con costo extra de movilización).
 */
export function evaluateCasualOrderModality(
  totalPlates: number,
  onsiteThreshold = 25,
): CasualModalityEvaluation {
  const plates = Math.max(0, Math.floor(totalPlates));
  const canPrepareOnsite = plates >= onsiteThreshold;
  return {
    totalPlates: plates,
    onsiteThreshold,
    canPrepareOnsite,
    platesRemainingForOnsite: Math.max(0, onsiteThreshold - plates),
    defaultModality: canPrepareOnsite ? 'onsite_event' : 'pickup_trays',
  };
}

export interface BoquitasValidationResult {
  totalUnits: number;
  minUnits: number;
  isValidMinimum: boolean;
  missingUnits: number;
  subtotal: number;
}

export const TORREJAS_SKU = 'BOQ-TORREJAS';

export interface TorrejasPricingResult {
  quantity: number;
  minUnits: number;
  isValidMinimum: boolean;
  missingUnits: number;
  effectiveUnitPrice: number;
  lineTotal: number;
  tierLabel: string;
}

/**
 * Regla oficial de Torrejas:
 * - Mínimo 6 unidades: 6 a 11 unidades -> L. 30 c/u (o basePrice)
 * - Exactamente 12 unidades -> paquete de L. 325
 * - 13 unidades en adelante -> L. 27 c/u
 */
export function calculateTorrejasPricing(
  quantity: number,
  basePrice = 30,
): TorrejasPricingResult {
  const qty = Math.max(0, Math.floor(quantity));
  const minUnits = 6;

  if (qty === 0) {
    return {
      quantity: 0,
      minUnits,
      isValidMinimum: true,
      missingUnits: 0,
      effectiveUnitPrice: basePrice,
      lineTotal: 0,
      tierLabel: `Mín. 6 · L. ${basePrice} c/u`,
    };
  }

  let lineTotal: number;
  let effectiveUnitPrice: number;
  let tierLabel: string;

  if (qty === 12) {
    lineTotal = 325;
    effectiveUnitPrice = roundMoney(325 / 12);
    tierLabel = 'Docena especial L. 325';
  } else if (qty >= 13) {
    effectiveUnitPrice = 27;
    lineTotal = roundMoney(qty * 27);
    tierLabel = 'L. 27 c/u (13+ unidades)';
  } else {
    effectiveUnitPrice = basePrice;
    lineTotal = roundMoney(qty * basePrice);
    tierLabel = `L. ${basePrice} c/u`;
  }

  return {
    quantity: qty,
    minUnits,
    isValidMinimum: qty >= minUnits,
    missingUnits: Math.max(0, minUnits - qty),
    effectiveUnitPrice,
    lineTotal,
    tierLabel,
  };
}

export function validateBoquitasOrder(
  totalUnits: number,
  unitPrice = 20,
  minUnits = 25,
): BoquitasValidationResult {
  const units = Math.max(0, Math.floor(totalUnits));
  return {
    totalUnits: units,
    minUnits,
    isValidMinimum: units >= minUnits,
    missingUnits: Math.max(0, minUnits - units),
    subtotal: roundMoney(units * unitPrice),
  };
}

export function isShortNoticeDate(
  eventDateIso: string,
  todayIso: string,
  shortNoticeDays = 3,
): boolean {
  const eventMs = Date.parse(`${eventDateIso}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(eventMs) || Number.isNaN(todayMs)) return false;
  const diffDays = Math.floor((eventMs - todayMs) / (1000 * 60 * 60 * 24));
  return diffDays < shortNoticeDays;
}

export function calculateQuoteTotals(
  items: QuoteLineItem[],
  applyIsv: boolean,
  isvRate = 0.15,
): { subtotal: number; isvAmount: number; totalAmount: number; itemTotals: Record<string, number> } {
  const itemTotals: Record<string, number> = {};
  let subtotal = 0;

  for (const item of items) {
    const lineTotal = roundMoney(item.quantity * item.unitPriceOverride);
    itemTotals[item.id] = lineTotal;
    subtotal = roundMoney(subtotal + lineTotal);
  }

  const isvAmount = applyIsv ? roundMoney(subtotal * isvRate) : 0;
  const totalAmount = roundMoney(subtotal + isvAmount);
  return { subtotal, isvAmount, totalAmount, itemTotals };
}
