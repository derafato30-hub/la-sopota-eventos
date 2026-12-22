export type PermissionCode =
  | 'orders:view'
  | 'orders:create_manual'
  | 'orders:approve_deny'
  | 'orders:edit_items'
  | 'orders:cancel_delete'
  | 'kds:view_production'
  | 'kds:update_status'
  | 'kds:print_comanda'
  | 'quotes:view_create'
  | 'quotes:override_price'
  | 'quotes:export_pdf'
  | 'quotes:convert_order'
  | 'finance:view_payments'
  | 'finance:record_payment'
  | 'finance:void_payment'
  | 'finance:view_reports'
  | 'catalog:edit_items'
  | 'catalog:edit_prices'
  | 'cms:edit_draft'
  | 'cms:publish'
  | 'users:manage_roles'
  | 'audit:view_logs';

export type MenuKind = 'seasonal' | 'corporate' | 'casual' | 'boquitas';
export type EventType = 'seasonal' | 'corporate' | 'casual' | 'boquitas' | 'custom';
export type OrderStatus =
  | 'pending_review'
  | 'approved'
  | 'confirmed'
  | 'in_preparation'
  | 'ready'
  | 'delivered'
  | 'denied'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'partial' | 'paid';
export type PaymentMethod =
  | 'efectivo'
  | 'transferencia_bac'
  | 'transferencia_ficohsa'
  | 'transferencia_atlantida'
  | 'transferencia_banpais'
  | 'deposito'
  | 'tarjeta_pos'
  | 'otro';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  roleCode: string;
  roleName: string;
  isSandboxAccount: boolean;
  permissions: PermissionCode[];
  onboardingCompleted: boolean;
}

export interface MenuSalesRules {
  menuSlug: string;
  minQuantity: number;
  minQuantityUnit: 'unidades' | 'invitados' | 'platos';
  allowOnsiteService: boolean;
  onsiteThresholdQty: number | null;
  onsiteBelowThresholdMessage?: string;
  onsiteMobilizationNotice?: string;
  shortNoticeDays: number;
  shortNoticeMessage: string;
  enableBoquitasUpsell: boolean;
  combo20TrayLabel: string;
  comboSidesMode?: 'strict_by_group' | 'flexible_total';
  comboSidesLimit?: number;
}

export interface ComboOption {
  optionKey: string;
  name: string;
  groupCode: 'arroz' | 'ensalada_fresca' | 'papa_vegetal' | 'bandejas_carne' | 'salsa' | 'carnes_tacos';
  isPremium: boolean;
  surchargePer5Pax: number;
  kitchenCategory: KdsUnitCategory;
}

export interface SelectedComboOption extends ComboOption {
  quantity?: number;
}

export type KdsUnitCategory =
  | 'carne'
  | 'ave'
  | 'arroz'
  | 'ensalada'
  | 'papa_vegetal'
  | 'personal'
  | 'boquita'
  | 'taqueada'
  | 'pupusas'
  | 'corporativo'
  | 'extra'
  | 'especial'
  | 'logistica';

export interface KdsProductionUnit {
  id: string;
  orderId: string;
  orderCode: string;
  customerName: string;
  eventDate: string; // YYYY-MM-DD
  eventTime: string; // HH:mm
  unitKey: string;
  unitLabel: string;
  traySizeLabel: string;
  category: KdsUnitCategory;
  trayIndex: number;
  trayTotalForItem: number;
  isServed: boolean;
  servedAt?: string | null;
}

export interface KdsTraySummaryCard {
  unitKey: string;
  unitLabel: string;
  traySizeLabel: string;
  category: KdsUnitCategory;
  total: number;
  served: number;
  pending: number;
  isAllDone: boolean;
}

export interface QuoteLineItem {
  id: string;
  sectionGroup: string;
  customName: string;
  description?: string;
  pricingUnit: 'unidad' | 'bandeja' | 'combo' | 'persona' | 'plato' | 'evento';
  quantity: number;
  catalogUnitPrice: number | null;
  unitPriceOverride: number;
  isCustomItem: boolean;
}
