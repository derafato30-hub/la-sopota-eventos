import { CHRISTMAS_SIDE_OPTIONS, DEFAULT_SALES_RULES } from './catalogSeed';
import type { ComboOption, MenuKind, MenuSalesRules } from '@/types/domain';

export interface CatalogProductItem {
  sku: string;
  name: string;
  description?: string;
  price: number;
  compareAtPrice?: number;
  servingsPax?: number;
  pricingUnit: 'unidad' | 'bandeja' | 'combo' | 'persona' | 'plato' | 'evento';
  includes?: string[];
  subGroup?: string;
  proteinConfig?: {
    requiredCount: number;
    allowMix: boolean;
    options: Array<{ key: string; name: string; surcharge?: number }>;
  };
  salsaOptions?: string[];
  meatChoiceCount?: number;
}

export interface CampaignLandingConfig {
  slug: string;
  title: string;
  headline: string;
  subtitle: string;
  heroImageUrl: string;
  ctaLabel: string;
  menuSlug: string;
}

export interface MenuDefinition {
  slug: string;
  name: string;
  shortName: string;
  subtitle: string;
  menuKind: MenuKind;
  badgeText: string;
  heroImageUrl: string;
  rules: MenuSalesRules;
}

export const OFFICIAL_MENUS: MenuDefinition[] = [
  {
    slug: 'navidad-2026',
    name: 'Reuniones Navideñas 2026',
    shortName: 'Navideño',
    subtitle: 'Cenas personales, combos familiares (5 a 20 personas) y Arma Tu Cena.',
    menuKind: 'seasonal',
    badgeText: 'Desde L. 220',
    heroImageUrl: '/media/campana-navidad-2026.jpg',
    rules: DEFAULT_SALES_RULES['navidad-2026'],
  },
  {
    slug: 'corporativos',
    name: 'Arma Tu Evento Corporativo',
    shortName: 'Corporativos',
    subtitle: 'Menús en vajilla de loza blanca, 2 guarniciones de alta gama, mesero y alquileres.',
    menuKind: 'corporate',
    badgeText: 'Mín. 15 invitados',
    heroImageUrl: '/media/campana-navidad-2026.jpg',
    rules: DEFAULT_SALES_RULES.corporativos,
  },
  {
    slug: 'eventos-casuales',
    name: 'Taqueadas y Pupusas',
    shortName: 'Taqueadas y Pupusas',
    subtitle: 'Tacos con doble tortilla, gringas, barra completa de salsas y pupusas mixtas.',
    menuKind: 'casual',
    badgeText: 'Desde L. 75',
    heroImageUrl: '/media/boquitas-navidenas.jpg',
    rules: DEFAULT_SALES_RULES['eventos-casuales'],
  },
  {
    slug: 'boquitas-navidenas',
    name: 'Boquitas Navideñas',
    shortName: 'Boquitas',
    subtitle: 'Saladas y dulces a solo L. 20 c/u (mínimo 25 unidades combinables).',
    menuKind: 'boquitas',
    badgeText: 'L. 20 c/u · Mín. 25',
    heroImageUrl: '/media/boquitas-navidenas.jpg',
    rules: DEFAULT_SALES_RULES['boquitas-navidenas'],
  },
];

export const OFFICIAL_LANDINGS: Record<string, CampaignLandingConfig> = {
  'navidad-2026': {
    slug: 'navidad-2026',
    title: 'Menú Navideño 2026',
    headline: 'Esta Navidad, tu único trabajo será servir la mesa.',
    subtitle: 'Cenas personales desde L. 220 y Combos Familiares para 5, 10, 15 y 20 personas.',
    heroImageUrl: '/media/campana-navidad-2026.jpg',
    ctaLabel: 'Armar Mi Cena Navideña',
    menuSlug: 'navidad-2026',
  },
  corporativos: {
    slug: 'corporativos',
    title: 'Eventos Corporativos y Catering',
    headline: 'Eleva tu reunión empresarial con La Sopota Banquetes.',
    subtitle: 'Propuesta gastronómica en loza blanca desde L. 250 por invitado (mín. 15 personas).',
    heroImageUrl: '/media/campana-navidad-2026.jpg',
    ctaLabel: 'Armar Mi Evento Corporativo',
    menuSlug: 'corporativos',
  },
  'taqueadas-pupusas': {
    slug: 'taqueadas-pupusas',
    title: 'Taqueadas y Pupusas para Eventos',
    headline: 'El sabor favorito de tus celebraciones casuales.',
    subtitle: 'Tacos doble tortilla, gringas y pupusas mixtas. Desde 25 platos vamos a tu evento.',
    heroImageUrl: '/media/boquitas-navidenas.jpg',
    ctaLabel: 'Pedir Taqueada o Pupusas',
    menuSlug: 'eventos-casuales',
  },
  boquitas: {
    slug: 'boquitas',
    title: 'Boquitas Navideñas',
    headline: 'Boquitas saladas y dulces a solo L. 20 c/u.',
    subtitle: 'Combina tus especialidades favoritas a partir de 25 unidades.',
    heroImageUrl: '/media/boquitas-navidenas.jpg',
    ctaLabel: 'Elegir Mis Boquitas',
    menuSlug: 'boquitas-navidenas',
  },
};

export const CHRISTMAS_PERSONAL_TRAYS: CatalogProductItem[] = [
  {
    sku: 'NAV-PERS-CLASICA',
    name: 'Bandeja Personal "La Clásica" (Ave)',
    description: 'Porción abundante en bandeja individual lista para servir.',
    price: 220,
    servingsPax: 1,
    pricingUnit: 'bandeja',
    includes: [
      'Cuarto de Pollo horneado tradicional',
      'Arroz con vegetales',
      'Ensalada de papas tradicional',
      'Ensalada de lechuga',
      '1 Panecillo',
    ],
  },
  {
    sku: 'NAV-PERS-TRADICIONAL',
    name: 'Bandeja Personal "La Tradicional" (Cerdo)',
    description: 'Medallones jugosos de pierna horneada en bandeja individual.',
    price: 300,
    servingsPax: 1,
    pricingUnit: 'bandeja',
    includes: [
      'Medallones de Pierna horneada (8 a 10 onzas)',
      'Arroz amarillo',
      'Ensalada de papas tradicional',
      'Ensalada de lechuga',
      '1 Panecillo',
    ],
  },
  {
    sku: 'NAV-PERS-MIXTA',
    name: 'Bandeja Personal "La Sopota Mixta"',
    description: 'Para los que comen fuerte: pierna + pollo y guarniciones navideñas.',
    price: 400,
    servingsPax: 1,
    pricingUnit: 'bandeja',
    includes: [
      'Porción de Pierna horneada y Porción de Pollo horneado',
      'Arroz navideño (con almendra y tocino)',
      'Ensalada de papa navideña',
      'Ensalada de lechuga',
      '1 Panecillo',
    ],
  },
];

export const CHRISTMAS_COMBOS: CatalogProductItem[] = [
  {
    sku: 'NAV-CMB5-NOCHEBUENA',
    name: 'Nochebuena Clásica (Ave)',
    subGroup: 'Para 5 Personas',
    price: 840,
    compareAtPrice: 900,
    servingsPax: 5,
    pricingUnit: 'combo',
    includes: [
      '1 Pollo horneado tradicional (o Pollo relleno por +L. 80)',
      '3 Guarniciones a elegir (para 5 personas)',
      '5 Panecillos',
    ],
    proteinConfig: {
      requiredCount: 1,
      allowMix: false,
      options: [
        { key: 'pollo_tradicional', name: 'Pollo horneado tradicional (4 a 6 lbs)' },
        { key: 'pollo_relleno', name: 'Pollo relleno (4 a 6 lbs)', surcharge: 80 },
      ],
    },
  },
  {
    sku: 'NAV-CMB5-TRADICION',
    name: 'Tradición Hondureña (Cerdo)',
    subGroup: 'Para 5 Personas',
    price: 1590,
    compareAtPrice: 1755,
    servingsPax: 5,
    pricingUnit: 'combo',
    includes: [
      '1 Bandeja de Pierna horneada (5 libras)',
      '3 Guarniciones a elegir (para 5 personas)',
      '5 Panecillos',
    ],
  },
  {
    sku: 'NAV-CMB5-BUENGUSTO',
    name: 'El Buen Gusto (Cerdo Especial)',
    subGroup: 'Para 5 Personas',
    price: 1750,
    compareAtPrice: 1900,
    servingsPax: 5,
    pricingUnit: 'combo',
    includes: [
      '1 Bandeja a elegir: Lomo relleno o Costilla BBQ (5 libras)',
      '3 Guarniciones a elegir (para 5 personas)',
      '5 Panecillos',
    ],
    proteinConfig: {
      requiredCount: 1,
      allowMix: false,
      options: [
        { key: 'lomo_relleno', name: 'Lomo relleno (5 libras)' },
        { key: 'costilla_bbq', name: 'Costilla BBQ (5 libras)' },
      ],
    },
  },
  {
    sku: 'NAV-CMB5-DUOFESTIVO',
    name: 'Dúo Festivo (Mixto Abundante)',
    subGroup: 'Para 5 Personas',
    price: 1950,
    compareAtPrice: 2100,
    servingsPax: 5,
    pricingUnit: 'combo',
    includes: [
      '1 Bandeja de Pierna horneada (5 libras)',
      '1 Pollo horneado tradicional (4 a 6 libras)',
      '3 Guarniciones a elegir (para 5 personas)',
      '5 Panecillos',
    ],
  },
  {
    sku: 'NAV-CMB10-GRANMESA',
    name: 'La Gran Mesa (10 personas - Mixto)',
    subGroup: 'Para Grupos Grandes',
    price: 2390,
    compareAtPrice: 2630,
    servingsPax: 10,
    pricingUnit: 'combo',
    includes: [
      '1 Bandeja de Pierna horneada (5 libras)',
      '1 Pollo horneado Grande (6 a 8 libras)',
      '3 Guarniciones a elegir (para 10 personas)',
      '10 Panecillos',
    ],
  },
  {
    sku: 'NAV-CMB15-BANQUETE',
    name: 'Banquete Familiar (15 personas - Mixto)',
    subGroup: 'Para Grupos Grandes',
    price: 3750,
    compareAtPrice: 3935,
    servingsPax: 15,
    pricingUnit: 'combo',
    includes: [
      '2 Bandejas a elegir (mezcla permitida): Pierna horneada o Costilla tradicional (10 libras total)',
      '1 Pollo horneado Grande (6 a 8 libras)',
      '3 Guarniciones a elegir (para 15 personas)',
      '15 Panecillos',
    ],
    proteinConfig: {
      requiredCount: 2,
      allowMix: true,
      options: [
        { key: 'pierna_horneada', name: 'Pierna horneada (5 libras)' },
        { key: 'costilla_tradicional', name: 'Costilla tradicional (5 libras)' },
      ],
    },
  },
  {
    sku: 'NAV-CMB20-FINANIO',
    name: 'Fiesta de Fin de Año (20 personas - Mixto)',
    subGroup: 'Para Grupos Grandes',
    price: 4700,
    compareAtPrice: 4920,
    servingsPax: 20,
    pricingUnit: 'combo',
    includes: [
      '2 Bandejas a elegir (mezcla permitida): Pierna horneada o Costilla tradicional (10 libras total)',
      '2 Pollos horneados Grandes (6 a 8 libras cada uno)',
      '3 Guarniciones a elegir (para 20 personas)',
      '20 Panecillos',
    ],
    proteinConfig: {
      requiredCount: 2,
      allowMix: true,
      options: [
        { key: 'pierna_horneada', name: 'Pierna horneada (5 libras)' },
        { key: 'costilla_tradicional', name: 'Costilla tradicional (5 libras)' },
      ],
    },
  },
];

export const ARMA_TU_CENA_MEATS: CatalogProductItem[] = [
  { sku: 'NAV-CARNE-PIERNA', name: 'Pierna horneada (Bandeja 5 libras)', price: 980, servingsPax: 5, pricingUnit: 'bandeja' },
  { sku: 'NAV-CARNE-COSTILLA', name: 'Costilla tradicional (Bandeja 5 libras)', price: 1010, servingsPax: 5, pricingUnit: 'bandeja' },
  { sku: 'NAV-CARNE-COSTILLABBQ', name: 'Costilla BBQ (Bandeja 5 libras)', price: 1065, servingsPax: 5, pricingUnit: 'bandeja' },
  { sku: 'NAV-CARNE-LOMO', name: 'Lomo relleno (Bandeja 5 libras)', price: 1125, servingsPax: 5, pricingUnit: 'bandeja' },
  { sku: 'NAV-AVE-POLLO-46', name: 'Pollo horneado tradicional (4 a 6 libras)', price: 345, servingsPax: 5, pricingUnit: 'unidad' },
  { sku: 'NAV-AVE-POLLO-68', name: 'Pollo horneado tradicional Grande (6 a 8 libras)', price: 520, servingsPax: 8, pricingUnit: 'unidad' },
  { sku: 'NAV-AVE-POLLORELL-46', name: 'Pollo horneado tradicional relleno (4 a 6 libras)', price: 460, servingsPax: 5, pricingUnit: 'unidad' },
  { sku: 'NAV-AVE-POLLORELL-68', name: 'Pollo horneado tradicional relleno Grande (6 a 8 libras)', price: 690, servingsPax: 8, pricingUnit: 'unidad' },
];

export interface SideDishTableItem {
  key: string;
  group: 'Arroces' | 'Ensaladas Frescas' | 'Papas y Vegetales';
  name: string;
  prices: { 5: number; 10: number; 15: number };
}

export const ARMA_TU_CENA_SIDES: SideDishTableItem[] = [
  { key: 'arroz_amarillo', group: 'Arroces', name: 'Arroz amarillo', prices: { 5: 210, 10: 315, 15: 420 } },
  { key: 'arroz_vegetales', group: 'Arroces', name: 'Arroz con vegetales', prices: { 5: 265, 10: 370, 15: 475 } },
  { key: 'arroz_navideno', group: 'Arroces', name: 'Arroz navideño (almendra y tocino)', prices: { 5: 330, 10: 440, 15: 550 } },
  { key: 'ensalada_lechuga', group: 'Ensaladas Frescas', name: 'Ensalada de lechuga tradicional', prices: { 5: 210, 10: 315, 15: 420 } },
  { key: 'ensalada_coditos', group: 'Ensaladas Frescas', name: 'Ensalada de coditos con jamón y queso', prices: { 5: 330, 10: 440, 15: 550 } },
  { key: 'ensalada_tornillos', group: 'Ensaladas Frescas', name: 'Ensalada de tornillos con brócoli y tocino', prices: { 5: 330, 10: 440, 15: 550 } },
  { key: 'ensalada_waldorf', group: 'Ensaladas Frescas', name: 'Ensalada Waldorf (manzana, uva, frutos secos)', prices: { 5: 385, 10: 495, 15: 605 } },
  { key: 'ensalada_papas_tradicional', group: 'Papas y Vegetales', name: 'Ensalada de papas tradicional', prices: { 5: 210, 10: 315, 15: 420 } },
  { key: 'pure_papas_cremoso', group: 'Papas y Vegetales', name: 'Puré de papas cremoso (con gravy)', prices: { 5: 265, 10: 370, 15: 475 } },
  { key: 'ensalada_papa_navidena', group: 'Papas y Vegetales', name: 'Ensalada de papa navideña (con manzana)', prices: { 5: 275, 10: 385, 15: 495 } },
  { key: 'papas_gratinadas', group: 'Papas y Vegetales', name: 'Papas gratinadas (3 quesos)', prices: { 5: 330, 10: 440, 15: 550 } },
  { key: 'vegetales_vapor', group: 'Papas y Vegetales', name: 'Vegetales mixtos al vapor', prices: { 5: 265, 10: 370, 15: 475 } },
  { key: 'vegetales_crema_brocoli', group: 'Papas y Vegetales', name: 'Vegetales en crema de brócoli', prices: { 5: 330, 10: 440, 15: 550 } },
  { key: 'vegetales_crema_hongos', group: 'Papas y Vegetales', name: 'Vegetales en crema de hongos', prices: { 5: 330, 10: 440, 15: 550 } },
];

export const ARMA_TU_CENA_EXTRAS: CatalogProductItem[] = [
  { sku: 'NAV-EXT-PANECILLO', name: 'Panecillo', price: 5, pricingUnit: 'unidad' },
  { sku: 'NAV-EXT-TORTILLA', name: 'Tortillas', price: 2, pricingUnit: 'unidad' },
  { sku: 'NAV-EXT-GRAVY', name: 'Gravy', price: 40, pricingUnit: 'unidad' },
  { sku: 'NAV-EXT-ADEREZO', name: 'Aderezo de la casa', price: 40, pricingUnit: 'unidad' },
];

export const BOQUITAS_CATALOG: Array<{ sku: string; name: string; group: 'Saladas' | 'Dulces'; price: number }> = [
  { sku: 'BOQ-DEDITOS', name: 'Deditos de queso', group: 'Saladas', price: 20 },
  { sku: 'BOQ-ROLL-JAMON', name: 'Rollito de jamón y queso', group: 'Saladas', price: 20 },
  { sku: 'BOQ-ROLL-POLLO', name: 'Rollito de pollo', group: 'Saladas', price: 20 },
  { sku: 'BOQ-EMPANADITA', name: 'Empanadita de carne', group: 'Saladas', price: 20 },
  { sku: 'BOQ-TAQUITO', name: 'Taquito', group: 'Saladas', price: 20 },
  { sku: 'BOQ-MINIPIZZA', name: 'Mini Pizza', group: 'Saladas', price: 20 },
  { sku: 'BOQ-CATRACHITAS', name: 'Catrachitas', group: 'Saladas', price: 20 },
  { sku: 'BOQ-FLAN', name: 'Shot de flan', group: 'Dulces', price: 20 },
  { sku: 'BOQ-MOSAICO', name: 'Gelatina Mosaico', group: 'Dulces', price: 20 },
  { sku: 'BOQ-ARROZLECHE', name: 'Vasito de Arroz con leche', group: 'Dulces', price: 20 },
  { sku: 'BOQ-TORREJAS', name: 'Torrejas', group: 'Dulces', price: 30 },
];

export const CORPORATE_PROTEINS: CatalogProductItem[] = [
  {
    sku: 'CORP-PROT-POLLO',
    name: 'Suprema de Pollo',
    description: 'Pechuga tierna bañada en la salsa caliente de su preferencia + 2 guarniciones + vajilla de loza blanca.',
    price: 250,
    pricingUnit: 'persona',
    salsaOptions: ['Crema de Quesos con Espinaca', 'Crema de Champiñones'],
  },
  {
    sku: 'CORP-PROT-CERDO',
    name: 'Medallones de Cerdo con Glaseado de Durazno y Romero',
    description: 'Corte magro bañado en reducción brillante y agridulce + 2 guarniciones + vajilla de loza blanca.',
    price: 280,
    pricingUnit: 'persona',
  },
  {
    sku: 'CORP-PROT-RES',
    name: 'Lomo de Res en Salsa de Vino Tinto y Champiñones',
    description: 'Medallón de res premium sellado en reducción profunda de vino tinto + 2 guarniciones + vajilla de loza blanca.',
    price: 350,
    pricingUnit: 'persona',
  },
];

export const CORPORATE_SIDES = [
  { sku: 'CORP-GUARN-PURE', name: 'Puré de Papa Sedoso', detail: 'Con crujiente de tocino premium y cebollín.' },
  { sku: 'CORP-GUARN-WALDORF', name: 'Ensalada Waldorf Ejecutiva', detail: 'Manzanas verdes, uvas, apio y nueces en aderezo ligero.' },
  { sku: 'CORP-GUARN-VERDOR', name: 'Ensalada de Verdor Fresco', detail: 'Tomates cherry, almendras y vinagreta de miel y mostaza.' },
  { sku: 'CORP-GUARN-PILAF', name: 'Arroz Pilaf a las Finas Hierbas', detail: 'Decorado con almendras fileteadas tostadas.' },
  { sku: 'CORP-GUARN-MILHOJAS', name: 'Milhojas de Papa (Gratin Dauphinois)', detail: 'Horneadas a fuego lento con crema y queso gruyer.' },
];

export const CORPORATE_COMPLEMENTS = [
  { sku: 'CORP-COMP-QUESOS', name: 'Mini Tabla de Quesos Individual (Bienvenida)', detail: 'Quesos madurados, jamón curado, nueces y jalea artesanal.', pricePerGuest: 200 },
  { sku: 'CORP-COMP-CHEESECAKE', name: 'Shots de Cheesecake de Maracuyá', detail: 'Postre sedoso con coulis vibrante servido en vaso cristalino.', pricePerGuest: 90 },
  { sku: 'CORP-COMP-TORREJA', name: 'Torreja Tradicional Ejecutiva', detail: 'Presentación estructurada bañada en crema de leche y especias cálidas.', pricePerGuest: 60 },
  { sku: 'CORP-COMP-ARROZLECHE', name: 'Copa Sedosa de Arroz con Leche', detail: 'Textura ultra cremosa con canela fina y almendra tostada.', pricePerGuest: 60 },
];

export const CORPORATE_LOGISTICS = [
  {
    sku: 'CORP-LOG-MESERO',
    name: 'Atención de Sala (Mesero Ejecutivo)',
    detail: 'Montaje previo, servicio sincronizado y desmontaje bajo protocolo "cero impacto".',
    price: 1000,
    isQuotedAside: false,
  },
  {
    sku: 'CORP-LOG-CRISTALERIA',
    name: 'Alquiler de Cristalería y Mobiliario Adicional',
    detail: 'Copas, chafing dishes, mantelería o cristalería especial (se detalla en cotización formal).',
    price: 0,
    isQuotedAside: true,
  },
  {
    sku: 'CORP-LOG-BEBIDAS',
    name: 'Incluir Refrescos / Estación de Bebidas',
    detail: 'Bebidas frías/refrescos para los invitados (se detalla en cotización formal).',
    price: 0,
    isQuotedAside: true,
  },
];

export const TACO_MEAT_CHOICES = ['Res asado', 'Al pastor (cerdo)', 'Pollo'];

export const CASUAL_PLATES: CatalogProductItem[] = [
  {
    sku: 'CAS-PLATO-1',
    name: 'Plato #1 — 3 Tacos y 1 Gringa',
    subGroup: 'Taqueadas',
    description: '1 taco de res asado, 1 taco al pastor de cerdo, 1 taco de pollo (doble tortilla) + 1 gringa de carne mixta y quesillo.',
    price: 170,
    pricingUnit: 'plato',
    includes: [
      'Todos con doble tortilla + 1 gringa de carne mixta y quesillo',
      'Tomate, chile dulce, cebolla, culantrillo, rábanos y limón',
      'Salsa blanca, salsa roja picante, guacamole, encurtido y jalapeño toreado',
      'Incluye platos, servilletas y bolsas para basura',
    ],
  },
  {
    sku: 'CAS-PLATO-2',
    name: 'Plato #2 — 2 Tacos y 1 Gringa',
    subGroup: 'Taqueadas',
    description: '2 tacos con carne a tu elección (doble tortilla) + 1 gringa de carne mixta y quesillo.',
    price: 140,
    pricingUnit: 'plato',
    meatChoiceCount: 2,
    includes: [
      '2 tacos carne a elección con doble tortilla + 1 gringa mixta con quesillo',
      'Barra completa: tomate, chile dulce, cebolla, culantrillo, salsa blanca/roja, guacamole, encurtido, jalapeño toreado, limón y rábanos',
      'Incluye platos, servilletas y bolsas para basura',
    ],
  },
  {
    sku: 'CAS-PLATO-3',
    name: 'Plato #3 — 3 Tacos',
    subGroup: 'Taqueadas',
    description: '3 tacos con carne a tu elección, doble tortilla y barra completa de acompañamientos.',
    price: 130,
    pricingUnit: 'plato',
    meatChoiceCount: 3,
    includes: [
      '3 tacos carne a elección con doble tortilla',
      'Barra completa: tomate, chile dulce, cebolla, culantrillo, salsa blanca/roja, guacamole, encurtido, jalapeño toreado, limón y rábanos',
      'Incluye platos, servilletas y bolsas para basura',
    ],
  },
  {
    sku: 'CAS-PLATO-4A',
    name: 'Plato #4 — 2 Pupusas Mixtas',
    subGroup: 'Pupusas',
    description: '2 pupusas mixtas de chicharrón y quesillo recién hechas.',
    price: 75,
    pricingUnit: 'plato',
    includes: [
      '2 pupusas mixtas (chicharrón y quesillo)',
      'Ensalada de repollo, encurtido de la casa, salsa roja y salsa picante',
      'Incluye platos, servilletas y bolsas para basura',
    ],
  },
  {
    sku: 'CAS-PLATO-4B',
    name: 'Plato #4 — 3 Pupusas Mixtas',
    subGroup: 'Pupusas',
    description: '3 pupusas mixtas de chicharrón y quesillo recién hechas.',
    price: 100,
    pricingUnit: 'plato',
    includes: [
      '3 pupusas mixtas (chicharrón y quesillo)',
      'Ensalada de repollo, encurtido de la casa, salsa roja y salsa picante',
      'Incluye platos, servilletas y bolsas para basura',
    ],
  },
];

export { CHRISTMAS_SIDE_OPTIONS };
export type { ComboOption };
