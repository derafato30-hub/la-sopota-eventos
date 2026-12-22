import { describe, expect, it } from 'vitest';
import {
  calculateComboPricing,
  calculateCorporateEventPricing,
  calculateQuoteTotals,
  calculateTorrejasPricing,
  evaluateCasualOrderModality,
  isShortNoticeDate,
  validateBoquitasOrder,
} from '../pricing';
import type { SelectedComboOption } from '@/types/domain';

const ARROZ_NAVIDENO: SelectedComboOption = {
  optionKey: 'arroz_navideno',
  name: 'Arroz navideño',
  groupCode: 'arroz',
  isPremium: true,
  surchargePer5Pax: 50,
  kitchenCategory: 'arroz',
};

const WALDORF: SelectedComboOption = {
  optionKey: 'ensalada_waldorf',
  name: 'Ensalada Waldorf',
  groupCode: 'ensalada_fresca',
  isPremium: true,
  surchargePer5Pax: 50,
  kitchenCategory: 'ensalada',
};

const PAPAS_GRATINADAS: SelectedComboOption = {
  optionKey: 'papas_gratinadas',
  name: 'Papas gratinadas (3 quesos)',
  groupCode: 'papa_vegetal',
  isPremium: true,
  surchargePer5Pax: 50,
  kitchenCategory: 'papa_vegetal',
};

const PURE_CREMOSO: SelectedComboOption = {
  optionKey: 'pure_cremoso',
  name: 'Puré de papas cremoso',
  groupCode: 'papa_vegetal',
  isPremium: false,
  surchargePer5Pax: 0,
  kitchenCategory: 'papa_vegetal',
};

describe('Motor de Precios — La Sopota Eventos', () => {
  it('calcula recargo Premium exacto para combo de 5 personas (+L. 50 por premium)', () => {
    const res = calculateComboPricing({
      basePrice: 1590, // Tradición Hondureña
      servingsPax: 5,
      selectedOptions: [ARROZ_NAVIDENO, WALDORF, PURE_CREMOSO],
    });
    expect(res.premiumOptionCount).toBe(2);
    expect(res.unitSurchargeTotal).toBe(100);
    expect(res.unitFinalPrice).toBe(1690);
  });

  it('escala recargo Premium proporcionalmente en combos de 10, 15 y 20 personas', () => {
    // 10 personas con 2 premium: (10/5)*50*2 = +L. 200
    const res10 = calculateComboPricing({
      basePrice: 2390,
      servingsPax: 10,
      selectedOptions: [ARROZ_NAVIDENO, WALDORF, PURE_CREMOSO],
    });
    expect(res10.unitSurchargeTotal).toBe(200);
    expect(res10.unitFinalPrice).toBe(2590);

    // 20 personas con 3 premium: (20/5)*50*3 = +L. 600
    const res20 = calculateComboPricing({
      basePrice: 4700,
      servingsPax: 20,
      selectedOptions: [ARROZ_NAVIDENO, WALDORF, PAPAS_GRATINADAS],
    });
    expect(res20.unitSurchargeTotal).toBe(600);
    expect(res20.unitFinalPrice).toBe(5300);
  });

  it('valida mínimo de 15 invitados en Arma Tu Evento Corporativo + ISV opcional 15%', () => {
    const invalid = calculateCorporateEventPricing({
      guestCount: 14,
      proteinPricePerGuest: 250,
      complementsPerGuest: [],
      logisticsPerEvent: [],
    });
    expect(invalid.isValidMinimum).toBe(false);
    expect(invalid.missingGuests).toBe(1);

    const validWithIsv = calculateCorporateEventPricing({
      guestCount: 20,
      proteinPricePerGuest: 280, // Cerdo
      complementsPerGuest: [{ name: 'Shots Cheesecake', pricePerGuest: 90 }],
      logisticsPerEvent: [{ name: 'Mesero Ejecutivo', price: 1000 }],
      boquitasTotal: 500,
      applyIsv: true,
    });
    // Comida: (280+90)*20 = 7,400 + Logística 1,000 + Boquitas 500 = 8,900
    // ISV 15%: 1,335 -> Total 10,235
    expect(validWithIsv.isValidMinimum).toBe(true);
    expect(validWithIsv.perGuestTotal).toBe(370);
    expect(validWithIsv.subtotal).toBe(8900);
    expect(validWithIsv.isvAmount).toBe(1335);
    expect(validWithIsv.grandTotal).toBe(10235);
  });

  it('evalúa el umbral exacto de 25 platos en Eventos Casuales (24 recoger vs 25 en sitio)', () => {
    const under = evaluateCasualOrderModality(24, 25);
    expect(under.canPrepareOnsite).toBe(false);
    expect(under.platesRemainingForOnsite).toBe(1);
    expect(under.defaultModality).toBe('pickup_trays');

    const exact = evaluateCasualOrderModality(25, 25);
    expect(exact.canPrepareOnsite).toBe(true);
    expect(exact.platesRemainingForOnsite).toBe(0);
    expect(exact.defaultModality).toBe('onsite_event');
  });

  it('valida el mínimo de 25 unidades en Boquitas Navideñas a L. 20 c/u', () => {
    expect(validateBoquitasOrder(24).isValidMinimum).toBe(false);
    const valid = validateBoquitasOrder(25);
    expect(valid.isValidMinimum).toBe(true);
    expect(valid.subtotal).toBe(500);
  });

  it('detecta alerta de menos de 3 días de antelación', () => {
    expect(isShortNoticeDate('2026-12-23', '2026-12-21', 3)).toBe(true);
    expect(isShortNoticeDate('2026-12-24', '2026-12-21', 3)).toBe(false);
  });

  it('calcula cotización respetando precios negociados (override) e ítems personalizados', () => {
    const totals = calculateQuoteTotals(
      [
        {
          id: '1',
          sectionGroup: 'I. Menú Principal',
          customName: 'Suprema de Pollo (Precio Negociado)',
          pricingUnit: 'persona',
          quantity: 30,
          catalogUnitPrice: 250,
          unitPriceOverride: 235,
          isCustomItem: false,
        },
        {
          id: '2',
          sectionGroup: 'III. Logística',
          customName: 'Alquiler de Cristalería y Movilización',
          pricingUnit: 'evento',
          quantity: 1,
          catalogUnitPrice: null,
          unitPriceOverride: 1850,
          isCustomItem: true,
        },
      ],
      true,
      0.15,
    );
    // 30*235 = 7050 + 1850 = 8900; ISV 15% = 1335; Total = 10235
    expect(totals.subtotal).toBe(8900);
    expect(totals.isvAmount).toBe(1335);
    expect(totals.totalAmount).toBe(10235);
  });

  it('aplica mínimo de 6 y precios escalonados en Torrejas (6-11: L.30, 12: L.325, 13+: L.27)', () => {
    expect(calculateTorrejasPricing(5).isValidMinimum).toBe(false);
    expect(calculateTorrejasPricing(6)).toMatchObject({ isValidMinimum: true, lineTotal: 180 });
    expect(calculateTorrejasPricing(11)).toMatchObject({ isValidMinimum: true, lineTotal: 330 });
    expect(calculateTorrejasPricing(12)).toMatchObject({ isValidMinimum: true, lineTotal: 325 });
    expect(calculateTorrejasPricing(13)).toMatchObject({ isValidMinimum: true, lineTotal: 351 });
  });
});
