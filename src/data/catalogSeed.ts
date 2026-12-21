import type { ComboOption, MenuSalesRules } from '@/types/domain';

export const CHRISTMAS_SIDE_OPTIONS: {
  arroz: ComboOption[];
  ensalada_fresca: ComboOption[];
  papa_vegetal: ComboOption[];
} = {
  arroz: [
    { optionKey: 'arroz_amarillo', name: 'Arroz amarillo', groupCode: 'arroz', isPremium: false, surchargePer5Pax: 0, kitchenCategory: 'arroz' },
    { optionKey: 'arroz_vegetales', name: 'Arroz con vegetales', groupCode: 'arroz', isPremium: false, surchargePer5Pax: 0, kitchenCategory: 'arroz' },
    { optionKey: 'arroz_navideno', name: 'Arroz navideño (almendra y tocino)', groupCode: 'arroz', isPremium: true, surchargePer5Pax: 50, kitchenCategory: 'arroz' },
  ],
  ensalada_fresca: [
    { optionKey: 'ensalada_lechuga', name: 'Ensalada de lechuga tradicional', groupCode: 'ensalada_fresca', isPremium: false, surchargePer5Pax: 0, kitchenCategory: 'ensalada' },
    { optionKey: 'ensalada_coditos', name: 'Ensalada de coditos con jamón y queso', groupCode: 'ensalada_fresca', isPremium: false, surchargePer5Pax: 0, kitchenCategory: 'ensalada' },
    { optionKey: 'ensalada_tornillos', name: 'Ensalada de tornillos con brócoli y tocino', groupCode: 'ensalada_fresca', isPremium: false, surchargePer5Pax: 0, kitchenCategory: 'ensalada' },
    { optionKey: 'ensalada_waldorf', name: 'Ensalada Waldorf (manzana, uva, frutos secos)', groupCode: 'ensalada_fresca', isPremium: true, surchargePer5Pax: 50, kitchenCategory: 'ensalada' },
  ],
  papa_vegetal: [
    { optionKey: 'ensalada_papas_tradicional', name: 'Ensalada de papas tradicional', groupCode: 'papa_vegetal', isPremium: false, surchargePer5Pax: 0, kitchenCategory: 'papa_vegetal' },
    { optionKey: 'pure_papas_cremoso', name: 'Puré de papas cremoso (con gravy)', groupCode: 'papa_vegetal', isPremium: false, surchargePer5Pax: 0, kitchenCategory: 'papa_vegetal' },
    { optionKey: 'ensalada_papa_navidena', name: 'Ensalada de papa navideña (con manzana)', groupCode: 'papa_vegetal', isPremium: false, surchargePer5Pax: 0, kitchenCategory: 'papa_vegetal' },
    { optionKey: 'papas_gratinadas', name: 'Papas gratinadas (3 quesos)', groupCode: 'papa_vegetal', isPremium: true, surchargePer5Pax: 50, kitchenCategory: 'papa_vegetal' },
    { optionKey: 'vegetales_vapor', name: 'Vegetales mixtos al vapor', groupCode: 'papa_vegetal', isPremium: false, surchargePer5Pax: 0, kitchenCategory: 'papa_vegetal' },
    { optionKey: 'vegetales_crema_brocoli', name: 'Vegetales en crema de brócoli', groupCode: 'papa_vegetal', isPremium: false, surchargePer5Pax: 0, kitchenCategory: 'papa_vegetal' },
    { optionKey: 'vegetales_crema_hongos', name: 'Vegetales en crema de hongos', groupCode: 'papa_vegetal', isPremium: false, surchargePer5Pax: 0, kitchenCategory: 'papa_vegetal' },
  ],
};

export const DEFAULT_SALES_RULES: Record<string, MenuSalesRules> = {
  'navidad-2026': {
    menuSlug: 'navidad-2026',
    minQuantity: 1,
    minQuantityUnit: 'unidades',
    allowOnsiteService: false,
    onsiteThresholdQty: null,
    onsiteBelowThresholdMessage: 'Todos los pedidos navideños se entregan empacados en bandejas para recoger en local.',
    shortNoticeDays: 3,
    shortNoticeMessage: 'Pedido con menos de 3 días de antelación: quedará sujeto a confirmación de disponibilidad.',
    enableBoquitasUpsell: true,
    combo20TrayLabel: '1 bandeja de 20 personas / 2 bandejas de 10 personas',
    comboSidesMode: 'flexible_total',
    comboSidesLimit: 3,
  },
  corporativos: {
    menuSlug: 'corporativos',
    minQuantity: 15,
    minQuantityUnit: 'invitados',
    allowOnsiteService: true,
    onsiteThresholdQty: 15,
    onsiteBelowThresholdMessage: 'Los menús corporativos requieren un mínimo de 15 invitados.',
    onsiteMobilizationNotice: 'La movilización hacia el lugar del evento conlleva un costo adicional según la ubicación.',
    shortNoticeDays: 3,
    shortNoticeMessage: 'Evento con menos de 3 días de antelación: sujeto a confirmación de cupo en agenda.',
    enableBoquitasUpsell: true,
    combo20TrayLabel: '1 bandeja de 20 personas / 2 bandejas de 10 personas',
    comboSidesMode: 'flexible_total',
    comboSidesLimit: 3,
  },
  'eventos-casuales': {
    menuSlug: 'eventos-casuales',
    minQuantity: 1,
    minQuantityUnit: 'platos',
    allowOnsiteService: true,
    onsiteThresholdQty: 25,
    onsiteBelowThresholdMessage: 'Con menos de 25 platos puedes pasar a recoger en bandejas. Desde 25 platos habilitamos preparación en tu evento.',
    onsiteMobilizationNotice: 'La preparación en el lugar del evento (25+ platos) conlleva un costo extra por movilización según zona.',
    shortNoticeDays: 3,
    shortNoticeMessage: 'Evento con menos de 3 días de antelación: sujeto a confirmación de disponibilidad.',
    enableBoquitasUpsell: true,
    combo20TrayLabel: '1 bandeja de 20 personas / 2 bandejas de 10 personas',
    comboSidesMode: 'flexible_total',
    comboSidesLimit: 3,
  },
  'boquitas-navidenas': {
    menuSlug: 'boquitas-navidenas',
    minQuantity: 25,
    minQuantityUnit: 'unidades',
    allowOnsiteService: false,
    onsiteThresholdQty: null,
    onsiteBelowThresholdMessage: 'El pedido mínimo de Boquitas Navideñas es de 25 unidades (combinables).',
    shortNoticeDays: 3,
    shortNoticeMessage: 'Pedido con menos de 3 días de antelación: sujeto a confirmación de disponibilidad.',
    enableBoquitasUpsell: false,
    combo20TrayLabel: '1 bandeja de 20 personas / 2 bandejas de 10 personas',
  },
};
