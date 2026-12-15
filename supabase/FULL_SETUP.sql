-- ============================================================================
-- La Sopota Eventos â€” MigraciÃ³n 0001: Esquema Inicial Completo (PostgreSQL 15+)
-- Cubre Pilares 1 (CMS), 2 (Pedidos/CatÃ¡logos/Reglas) y 3 (Ops/KDS/Finanzas/PDF/RBAC)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Secuencias para cÃ³digos legibles
CREATE SEQUENCE IF NOT EXISTS public.order_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public.quote_code_seq START WITH 1 INCREMENT BY 1;

CREATE OR REPLACE FUNCTION public.generate_order_code()
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  seq_val BIGINT;
BEGIN
  seq_val := nextval('public.order_code_seq');
  RETURN 'LSP-' || EXTRACT(YEAR FROM NOW())::TEXT || '-' || LPAD(seq_val::TEXT, 4, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_quote_code()
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  seq_val BIGINT;
BEGIN
  seq_val := nextval('public.quote_code_seq');
  RETURN 'COT-' || EXTRACT(YEAR FROM NOW())::TEXT || '-' || LPAD(seq_val::TEXT, 4, '0');
END;
$$;

-- Helper genÃ©rico para updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 1. RBAC GRANULAR, USUARIOS, ONBOARDING, PUSH Y AUDITORÃA
-- ============================================================================

CREATE TABLE public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL, -- ej: 'finance:record_payment'
  module TEXT NOT NULL,
  name TEXT NOT NULL,
  sensitivity TEXT NOT NULL CHECK (sensitivity IN ('low', 'medium', 'high', 'critical')),
  description TEXT
);

CREATE TABLE public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role_id UUID NOT NULL REFERENCES public.roles(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_sandbox_account BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.user_onboarding_progress (
  user_id UUID PRIMARY KEY REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  dismissed_banner BOOLEAN NOT NULL DEFAULT FALSE,
  completed_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_step_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  endpoint TEXT UNIQUE NOT NULL,
  p256dh TEXT NOT NULL,
  auth_key TEXT NOT NULL,
  device_label TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  old_data JSONB,
  new_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- ============================================================================
-- 2. CONFIGURACIÃ“N GLOBAL Y CMS ESTILO SHOPIFY (PILAR 1 â€” CERO HARDCODING)
-- ============================================================================

CREATE TABLE public.site_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  brand_name TEXT NOT NULL DEFAULT 'La Sopota Eventos',
  catering_brand_name TEXT NOT NULL DEFAULT 'La Sopota Banquetes y Reuniones',
  slogan TEXT NOT NULL DEFAULT 'Esta Navidad, el Ãºnico trabajo en tu cocina serÃ¡ servir la mesa. Del sazÃ³n se encarga La Sopota.',
  footer_slogan TEXT NOT NULL DEFAULT 'LA MADRE DE TODAS LAS CENAS NAVIDEÃ‘AS',
  whatsapp_number TEXT NOT NULL DEFAULT '50498087101',
  whatsapp_display TEXT NOT NULL DEFAULT '+504 9808-7101',
  city_location TEXT NOT NULL DEFAULT 'Comayagua, Honduras',
  logo_main_url TEXT,
  logo_catering_url TEXT,
  accent_color TEXT NOT NULL DEFAULT '#D4AF37',
  bg_color TEXT NOT NULL DEFAULT '#141311',
  social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  bank_accounts JSONB NOT NULL DEFAULT '[]'::jsonb,
  isv_rate NUMERIC(5,4) NOT NULL DEFAULT 0.1500,
  whatsapp_templates JSONB NOT NULL DEFAULT '{}'::jsonb,
  quote_default_terms TEXT NOT NULL DEFAULT 'Para reservar formalmente la fecha en nuestro calendario de operaciones se requiere un anticipo al confirmar el servicio. Precios expresados en Lempiras.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.cms_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key TEXT UNIQUE NOT NULL,
  section_type TEXT NOT NULL CHECK (
    section_type IN ('hero', 'campaign_banner', 'services_grid', 'success_cases', 'testimonials', 'how_it_works', 'media_text')
  ),
  label TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  draft_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  previous_published_config JSONB,
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_cms_sections_order ON public.cms_sections(sort_order ASC);

CREATE TABLE public.media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name TEXT NOT NULL,
  storage_path TEXT UNIQUE NOT NULL,
  public_url TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  uploaded_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. CATÃLOGOS, REGLAS DE VENTA CONFIGURABLES Y LANDINGS (PILAR 2)
-- ============================================================================

CREATE TABLE public.menus (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL, -- 'navidad-2026', 'corporativos', 'eventos-casuales', 'boquitas-navidenas'
  name TEXT NOT NULL,
  subtitle TEXT,
  menu_kind TEXT NOT NULL CHECK (menu_kind IN ('seasonal', 'corporate', 'casual', 'boquitas')),
  hero_image_url TEXT,
  badge_text TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.menu_sales_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_id UUID UNIQUE NOT NULL REFERENCES public.menus(id) ON DELETE CASCADE,
  min_quantity INT NOT NULL DEFAULT 1,
  min_quantity_unit TEXT NOT NULL DEFAULT 'unidades', -- 'unidades', 'invitados', 'platos'
  allow_onsite_service BOOLEAN NOT NULL DEFAULT FALSE,
  onsite_threshold_qty INT, -- ej: 25 platos en taqueadas/pupusas
  onsite_below_threshold_message TEXT,
  onsite_mobilization_notice TEXT,
  short_notice_days INT NOT NULL DEFAULT 3,
  short_notice_message TEXT NOT NULL DEFAULT 'Pedido con menos de 3 dÃ­as de antelaciÃ³n: quedarÃ¡ sujeto a confirmaciÃ³n de disponibilidad.',
  enable_boquitas_upsell BOOLEAN NOT NULL DEFAULT FALSE,
  combo_20_tray_label TEXT NOT NULL DEFAULT '1 bandeja de 20 personas / 2 bandejas de 10 personas',
  extra_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.menu_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_id UUID NOT NULL REFERENCES public.menus(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  category_kind TEXT NOT NULL DEFAULT 'standard', -- 'personal', 'combo', 'a_la_carte', 'protein_pp', 'side_included', 'complement_pp', 'logistics', 'boquita_salada', 'boquita_dulce', 'taqueada', 'pupusas'
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (menu_id, slug)
);

CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_id UUID NOT NULL REFERENCES public.menus(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.menu_categories(id) ON DELETE CASCADE,
  sku TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  pricing_unit TEXT NOT NULL DEFAULT 'unidad' CHECK (
    pricing_unit IN ('unidad', 'bandeja', 'combo', 'persona', 'plato', 'evento')
  ),
  servings_pax INT, -- 1, 5, 10, 15, 20
  compare_at_price NUMERIC(12,2), -- precio tachado real
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  includes_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  kitchen_bom JSONB NOT NULL DEFAULT '[]'::jsonb, -- receta de bandejas/unidades fÃ­sicas para KDS
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_products_menu_cat ON public.products(menu_id, category_id, is_active);

CREATE TABLE public.product_option_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  code TEXT NOT NULL, -- 'arroz', 'ensalada_fresca', 'papa_vegetal', 'bandejas_carne', 'salsa', 'carnes_tacos'
  name TEXT NOT NULL,
  min_select INT NOT NULL DEFAULT 1,
  max_select INT NOT NULL DEFAULT 1,
  allow_repeat BOOLEAN NOT NULL DEFAULT FALSE, -- ej: 2 bandejas (2 Pierna o 1 Pierna + 1 Costilla)
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE public.product_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.product_option_groups(id) ON DELETE CASCADE,
  option_key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  surcharge_per_5_pax NUMERIC(12,2) NOT NULL DEFAULT 0, -- L. 50 por cada 5 pax si is_premium = true
  fixed_surcharge NUMERIC(12,2) NOT NULL DEFAULT 0,
  kitchen_category TEXT NOT NULL DEFAULT 'guarnicion',
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE public.campaign_landings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL, -- '/c/navidad-2026'
  title TEXT NOT NULL,
  headline TEXT NOT NULL,
  subtitle TEXT,
  hero_image_url TEXT,
  cta_label TEXT NOT NULL DEFAULT 'Armar Mi Pedido',
  menu_id UUID NOT NULL REFERENCES public.menus(id) ON DELETE RESTRICT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  visits_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. CLIENTES, COTIZACIONES (PDF DUAL), PEDIDOS, FINANZAS Y KDS POR BANDEJAS
-- ============================================================================

CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone_whatsapp TEXT NOT NULL,
  company_name TEXT,
  email TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_customers_phone ON public.customers(phone_whatsapp);

CREATE TABLE public.quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_code TEXT UNIQUE NOT NULL DEFAULT public.generate_quote_code(),
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name_snapshot TEXT NOT NULL,
  customer_phone_snapshot TEXT,
  company_name_snapshot TEXT,
  event_type TEXT NOT NULL DEFAULT 'corporate', -- 'seasonal', 'corporate', 'casual', 'boquitas', 'custom'
  event_title TEXT,
  event_date DATE,
  event_time TIME,
  guest_count INT,
  has_catering_mobilization BOOLEAN NOT NULL DEFAULT FALSE,
  event_location_notes TEXT,
  apply_isv BOOLEAN NOT NULL DEFAULT FALSE,
  isv_rate NUMERIC(5,4) NOT NULL DEFAULT 0.1500,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  isv_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  pdf_theme_default TEXT NOT NULL DEFAULT 'dark' CHECK (pdf_theme_default IN ('dark', 'light')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'approved', 'converted', 'expired', 'cancelled')),
  valid_until DATE,
  terms_notes TEXT,
  is_test_quote BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.quote_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  section_group TEXT NOT NULL DEFAULT 'I. MenÃº Principal',
  custom_name TEXT NOT NULL,
  description TEXT,
  pricing_unit TEXT NOT NULL DEFAULT 'unidad',
  quantity NUMERIC(10,2) NOT NULL CHECK (quantity > 0),
  catalog_unit_price NUMERIC(12,2),
  unit_price_override NUMERIC(12,2) NOT NULL CHECK (unit_price_override >= 0),
  line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0),
  is_custom_item BOOLEAN NOT NULL DEFAULT FALSE,
  servings_pax INT,
  selections_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code TEXT UNIQUE NOT NULL DEFAULT public.generate_order_code(),
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name_snapshot TEXT NOT NULL,
  customer_phone_snapshot TEXT NOT NULL,
  source_landing_id UUID REFERENCES public.campaign_landings(id) ON DELETE SET NULL,
  source_quote_id UUID REFERENCES public.quotes(id) ON DELETE SET NULL,
  source_utm JSONB NOT NULL DEFAULT '{}'::jsonb,
  event_type TEXT NOT NULL DEFAULT 'seasonal' CHECK (event_type IN ('seasonal', 'corporate', 'casual', 'boquitas', 'custom')),
  event_date DATE NOT NULL,
  event_time TIME NOT NULL,
  guest_count INT,
  has_catering_mobilization BOOLEAN NOT NULL DEFAULT FALSE,
  event_location_notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    status IN ('pending_review', 'approved', 'confirmed', 'in_preparation', 'ready', 'delivered', 'denied', 'cancelled')
  ),
  denial_reason TEXT,
  is_short_notice BOOLEAN NOT NULL DEFAULT FALSE,
  apply_isv BOOLEAN NOT NULL DEFAULT FALSE,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_isv NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  balance_due NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'partial', 'paid')),
  kitchen_status TEXT NOT NULL DEFAULT 'pending' CHECK (kitchen_status IN ('pending', 'in_progress', 'ready')),
  notes TEXT,
  is_test_order BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_orders_event_date ON public.orders(event_date, event_time);
CREATE INDEX idx_orders_status ON public.orders(status, payment_status);
CREATE INDEX idx_orders_test_flag ON public.orders(is_test_order);

CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  source_quote_item_id UUID REFERENCES public.quote_items(id) ON DELETE SET NULL,
  item_name_snapshot TEXT NOT NULL,
  item_kind TEXT NOT NULL DEFAULT 'standard',
  is_custom_item BOOLEAN NOT NULL DEFAULT FALSE,
  servings_pax INT,
  quantity NUMERIC(10,2) NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  surcharge_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0),
  notes TEXT
);
CREATE INDEX idx_order_items_order ON public.order_items(order_id);

CREATE TABLE public.order_item_selections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  group_code TEXT NOT NULL,
  group_name TEXT NOT NULL,
  option_key TEXT NOT NULL,
  option_name TEXT NOT NULL,
  is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  surcharge_applied NUMERIC(12,2) NOT NULL DEFAULT 0,
  quantity INT NOT NULL DEFAULT 1
);

CREATE TABLE public.order_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL CHECK (
    payment_method IN ('efectivo', 'transferencia_bac', 'transferencia_ficohsa', 'transferencia_atlantida', 'transferencia_banpais', 'deposito', 'tarjeta_pos', 'otro')
  ),
  reference_number TEXT,
  receipt_image_url TEXT,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recorded_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  is_voided BOOLEAN NOT NULL DEFAULT FALSE,
  void_reason TEXT,
  voided_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  voided_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_payments_order ON public.order_payments(order_id, is_voided);
CREATE INDEX idx_payments_paid_at ON public.order_payments(paid_at DESC);

-- Tabla granular de bandejas/unidades fÃ­sicas para el KDS estilo La Sopota
CREATE TABLE public.kitchen_production_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES public.order_items(id) ON DELETE CASCADE,
  event_date DATE NOT NULL,
  event_time TIME NOT NULL,
  order_code TEXT NOT NULL,
  customer_name_snapshot TEXT NOT NULL,
  unit_key TEXT NOT NULL,         -- ej: 'arroz_navideno__5pax', 'pierna_horneada__5lb', 'tacos_plato_2'
  unit_label TEXT NOT NULL,       -- ej: 'Arroz navideÃ±o (Bandeja 5 personas)'
  tray_size_label TEXT NOT NULL,  -- ej: 'Bandeja 5 personas', '1 bandeja de 20 personas / 2 bandejas de 10 personas'
  category TEXT NOT NULL,         -- 'carne', 'ave', 'arroz', 'ensalada', 'papa_vegetal', 'personal', 'boquita', 'taqueada', 'pupusas', 'corporativo', 'extra', 'logistica'
  tray_index INT NOT NULL DEFAULT 1,
  tray_total_for_item INT NOT NULL DEFAULT 1,
  is_served BOOLEAN NOT NULL DEFAULT FALSE,
  served_at TIMESTAMPTZ,
  served_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  is_test_unit BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_kds_date_unit ON public.kitchen_production_units(event_date, unit_key, is_served);
CREATE INDEX idx_kds_order ON public.kitchen_production_units(order_id);

CREATE TABLE public.interaction_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL, -- 'whatsapp_click', 'date_interest', 'landing_visit', 'quote_request'
  menu_slug TEXT,
  landing_slug TEXT,
  target_date DATE,
  source_utm JSONB NOT NULL DEFAULT '{}'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_interactions_created ON public.interaction_events(created_at DESC);

-- Triggers de updated_at
CREATE TRIGGER trg_user_profiles_updated BEFORE UPDATE ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_site_settings_updated BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_cms_sections_updated BEFORE UPDATE ON public.cms_sections FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_menus_updated BEFORE UPDATE ON public.menus FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_menu_sales_rules_updated BEFORE UPDATE ON public.menu_sales_rules FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_campaign_landings_updated BEFORE UPDATE ON public.campaign_landings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_customers_updated BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_quotes_updated BEFORE UPDATE ON public.quotes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_orders_updated BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
-- ============================================================================
-- La Sopota Eventos â€” MigraciÃ³n 0002: Seguridad RLS (Deny-by-Default), RBAC,
-- Integridad Financiera, AuditorÃ­a Inmutable y RPCs Transaccionales
-- ============================================================================

-- 1. FUNCIONES DE AUTORIZACIÃ“N RBAC (SECURITY DEFINER)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.has_permission(p_perm_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_profiles up
    JOIN public.role_permissions rp ON rp.role_id = up.role_id
    JOIN public.permissions p ON p.id = rp.permission_id
    WHERE up.id = auth.uid()
      AND up.is_active = TRUE
      AND p.code = p_perm_code
  );
$$;

CREATE OR REPLACE FUNCTION public.is_sandbox_superadmin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_profiles up
    JOIN public.roles r ON r.id = up.role_id
    WHERE up.id = auth.uid()
      AND up.is_active = TRUE
      AND up.is_sandbox_account = TRUE
      AND r.code = 'superadmin'
  );
$$;

-- Vistas pÃºblicas seguras (nunca exponen draft_config ni campos internos)
CREATE OR REPLACE VIEW public.public_site_settings AS
SELECT
  brand_name,
  catering_brand_name,
  slogan,
  footer_slogan,
  whatsapp_number,
  whatsapp_display,
  city_location,
  logo_main_url,
  logo_catering_url,
  accent_color,
  bg_color,
  social_links,
  isv_rate,
  whatsapp_templates,
  quote_default_terms
FROM public.site_settings
WHERE id = 1;

CREATE OR REPLACE VIEW public.public_cms_sections AS
SELECT
  id,
  section_key,
  section_type,
  label,
  sort_order,
  published_config,
  published_at
FROM public.cms_sections
WHERE is_visible = TRUE
ORDER BY sort_order ASC;

GRANT SELECT ON public.public_site_settings TO anon, authenticated;
GRANT SELECT ON public.public_cms_sections TO anon, authenticated;

-- 2. ACTIVACIÃ“N DE RLS EN TODAS LAS TABLAS (DENY-BY-DEFAULT)
-- ============================================================================

ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_onboarding_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_sales_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_option_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_landings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_selections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_production_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interaction_events ENABLE ROW LEVEL SECURITY;

-- 3. POLÃTICAS PÃšBLICAS (SOLO LECTURA DE CATÃLOGO ACTIVO)
-- ============================================================================

CREATE POLICY "anon_read_active_menus" ON public.menus
  FOR SELECT TO anon, authenticated USING (is_active = TRUE OR public.has_permission('catalog:edit_items'));

CREATE POLICY "anon_read_sales_rules" ON public.menu_sales_rules
  FOR SELECT TO anon, authenticated USING (TRUE);

CREATE POLICY "anon_read_active_categories" ON public.menu_categories
  FOR SELECT TO anon, authenticated USING (is_active = TRUE OR public.has_permission('catalog:edit_items'));

CREATE POLICY "anon_read_active_products" ON public.products
  FOR SELECT TO anon, authenticated USING (is_active = TRUE OR public.has_permission('catalog:edit_items'));

CREATE POLICY "anon_read_option_groups" ON public.product_option_groups
  FOR SELECT TO anon, authenticated USING (TRUE);

CREATE POLICY "anon_read_options" ON public.product_options
  FOR SELECT TO anon, authenticated USING (TRUE);

CREATE POLICY "anon_read_active_landings" ON public.campaign_landings
  FOR SELECT TO anon, authenticated USING (is_active = TRUE OR public.has_permission('catalog:edit_items'));

-- 4. POLÃTICAS PRIVADAS DEL PILAR 3 (PROTEGIDAS POR RBAC)
-- ============================================================================

-- Perfil propio y onboarding
CREATE POLICY "self_read_profile" ON public.user_profiles
  FOR SELECT TO authenticated USING (id = auth.uid() OR public.has_permission('users:manage_roles'));

CREATE POLICY "admin_manage_profiles" ON public.user_profiles
  FOR ALL TO authenticated USING (public.has_permission('users:manage_roles')) WITH CHECK (public.has_permission('users:manage_roles'));

CREATE POLICY "self_manage_onboarding" ON public.user_onboarding_progress
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "self_manage_push" ON public.push_subscriptions
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- RBAC catÃ¡logo
CREATE POLICY "auth_read_rbac" ON public.roles FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "auth_read_perms" ON public.permissions FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "auth_read_role_perms" ON public.role_permissions FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "admin_manage_roles" ON public.roles FOR ALL TO authenticated USING (public.has_permission('users:manage_roles')) WITH CHECK (public.has_permission('users:manage_roles'));
CREATE POLICY "admin_manage_role_perms" ON public.role_permissions FOR ALL TO authenticated USING (public.has_permission('users:manage_roles')) WITH CHECK (public.has_permission('users:manage_roles'));

-- ConfiguraciÃ³n global & CMS
CREATE POLICY "admin_read_site_settings" ON public.site_settings
  FOR SELECT TO authenticated USING (public.has_permission('cms:edit_draft') OR public.has_permission('orders:view'));
CREATE POLICY "admin_update_site_settings" ON public.site_settings
  FOR UPDATE TO authenticated USING (public.has_permission('cms:publish')) WITH CHECK (public.has_permission('cms:publish'));

CREATE POLICY "cms_read_all" ON public.cms_sections
  FOR SELECT TO authenticated USING (public.has_permission('cms:edit_draft'));
CREATE POLICY "cms_edit_draft" ON public.cms_sections
  FOR ALL TO authenticated USING (public.has_permission('cms:edit_draft')) WITH CHECK (public.has_permission('cms:edit_draft'));

CREATE POLICY "media_manage" ON public.media_assets
  FOR ALL TO authenticated USING (public.has_permission('cms:edit_draft') OR public.has_permission('catalog:edit_items'))
  WITH CHECK (public.has_permission('cms:edit_draft') OR public.has_permission('catalog:edit_items'));

-- CatÃ¡logo y Reglas de Venta (Escritura solo con permiso)
CREATE POLICY "catalog_write_menus" ON public.menus FOR ALL TO authenticated USING (public.has_permission('catalog:edit_items')) WITH CHECK (public.has_permission('catalog:edit_items'));
CREATE POLICY "catalog_write_rules" ON public.menu_sales_rules FOR ALL TO authenticated USING (public.has_permission('catalog:edit_items')) WITH CHECK (public.has_permission('catalog:edit_items'));
CREATE POLICY "catalog_write_cats" ON public.menu_categories FOR ALL TO authenticated USING (public.has_permission('catalog:edit_items')) WITH CHECK (public.has_permission('catalog:edit_items'));
CREATE POLICY "catalog_write_products" ON public.products FOR ALL TO authenticated USING (public.has_permission('catalog:edit_items')) WITH CHECK (public.has_permission('catalog:edit_items'));
CREATE POLICY "catalog_write_opt_groups" ON public.product_option_groups FOR ALL TO authenticated USING (public.has_permission('catalog:edit_items')) WITH CHECK (public.has_permission('catalog:edit_items'));
CREATE POLICY "catalog_write_options" ON public.product_options FOR ALL TO authenticated USING (public.has_permission('catalog:edit_items')) WITH CHECK (public.has_permission('catalog:edit_items'));
CREATE POLICY "catalog_write_landings" ON public.campaign_landings FOR ALL TO authenticated USING (public.has_permission('catalog:edit_items')) WITH CHECK (public.has_permission('catalog:edit_items'));

-- Clientes, Pedidos, Pagos, Cotizaciones y KDS (0 acceso para anon)
CREATE POLICY "orders_read_customers" ON public.customers FOR SELECT TO authenticated USING (public.has_permission('orders:view') OR public.has_permission('quotes:view_create'));
CREATE POLICY "orders_write_customers" ON public.customers FOR ALL TO authenticated USING (public.has_permission('orders:create_manual') OR public.has_permission('quotes:view_create')) WITH CHECK (public.has_permission('orders:create_manual') OR public.has_permission('quotes:view_create'));

CREATE POLICY "orders_select" ON public.orders FOR SELECT TO authenticated USING (public.has_permission('orders:view'));
CREATE POLICY "orders_insert" ON public.orders FOR INSERT TO authenticated WITH CHECK (public.has_permission('orders:create_manual'));
CREATE POLICY "orders_update" ON public.orders FOR UPDATE TO authenticated USING (public.has_permission('orders:edit_items') OR public.has_permission('orders:approve_deny'));

CREATE POLICY "order_items_select" ON public.order_items FOR SELECT TO authenticated USING (public.has_permission('orders:view') OR public.has_permission('kds:view_production'));
CREATE POLICY "order_items_write" ON public.order_items FOR ALL TO authenticated USING (public.has_permission('orders:edit_items') OR public.has_permission('orders:create_manual')) WITH CHECK (public.has_permission('orders:edit_items') OR public.has_permission('orders:create_manual'));

CREATE POLICY "order_selections_select" ON public.order_item_selections FOR SELECT TO authenticated USING (public.has_permission('orders:view') OR public.has_permission('kds:view_production'));
CREATE POLICY "order_selections_write" ON public.order_item_selections FOR ALL TO authenticated USING (public.has_permission('orders:edit_items') OR public.has_permission('orders:create_manual')) WITH CHECK (public.has_permission('orders:edit_items') OR public.has_permission('orders:create_manual'));

CREATE POLICY "payments_select" ON public.order_payments FOR SELECT TO authenticated USING (public.has_permission('finance:view_payments'));
CREATE POLICY "payments_insert" ON public.order_payments FOR INSERT TO authenticated WITH CHECK (public.has_permission('finance:record_payment'));
CREATE POLICY "payments_void_update" ON public.order_payments FOR UPDATE TO authenticated USING (public.has_permission('finance:void_payment'));

CREATE POLICY "quotes_select" ON public.quotes FOR SELECT TO authenticated USING (public.has_permission('quotes:view_create'));
CREATE POLICY "quotes_write" ON public.quotes FOR ALL TO authenticated USING (public.has_permission('quotes:view_create')) WITH CHECK (public.has_permission('quotes:view_create'));
CREATE POLICY "quote_items_all" ON public.quote_items FOR ALL TO authenticated USING (public.has_permission('quotes:view_create')) WITH CHECK (public.has_permission('quotes:view_create'));

CREATE POLICY "kds_select" ON public.kitchen_production_units FOR SELECT TO authenticated USING (public.has_permission('kds:view_production'));
CREATE POLICY "kds_update" ON public.kitchen_production_units FOR UPDATE TO authenticated USING (public.has_permission('kds:update_status'));

CREATE POLICY "audit_read" ON public.audit_logs FOR SELECT TO authenticated USING (public.has_permission('audit:view_logs'));
CREATE POLICY "interactions_read" ON public.interaction_events FOR SELECT TO authenticated USING (public.has_permission('orders:view'));

-- 5. TRIGGERS DE INTEGRIDAD FINANCIERA Y AUDITORÃA INMUTABLE
-- ============================================================================

CREATE OR REPLACE FUNCTION public.recalculate_order_financials(p_order_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_total NUMERIC(12,2);
  v_paid NUMERIC(12,2);
  v_balance NUMERIC(12,2);
  v_status TEXT;
BEGIN
  SELECT total_amount INTO v_total FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT COALESCE(SUM(amount), 0) INTO v_paid
  FROM public.order_payments
  WHERE order_id = p_order_id AND is_voided = FALSE;

  v_balance := GREATEST(v_total - v_paid, 0);
  IF v_paid <= 0 THEN
    v_status := 'unpaid';
  ELSIF v_paid < v_total THEN
    v_status := 'partial';
  ELSE
    v_status := 'paid';
  END IF;

  UPDATE public.orders
  SET paid_amount = v_paid,
      balance_due = v_balance,
      payment_status = v_status
  WHERE id = p_order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_on_payment_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.recalculate_order_financials(NEW.order_id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_recalc_order_payments
AFTER INSERT OR UPDATE OF amount, is_voided ON public.order_payments
FOR EACH ROW EXECUTE FUNCTION public.trg_on_payment_change();

-- Impide borrado fÃ­sico de pagos reales (solo permite cascada al limpiar datos de prueba)
CREATE OR REPLACE FUNCTION public.prevent_real_payment_delete()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_is_test BOOLEAN;
BEGIN
  SELECT is_test_order INTO v_is_test FROM public.orders WHERE id = OLD.order_id;
  IF COALESCE(v_is_test, FALSE) = FALSE THEN
    RAISE EXCEPTION 'Los pagos reales son inmutables y no pueden eliminarse. Use anulaciÃ³n (void_order_payment).';
  END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_prevent_payment_delete
BEFORE DELETE ON public.order_payments
FOR EACH ROW EXECUTE FUNCTION public.prevent_real_payment_delete();

-- AuditorÃ­a automÃ¡tica de cambios sensibles
CREATE OR REPLACE FUNCTION public.log_audit_event()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, old_data, new_data)
  VALUES (
    auth.uid(),
    TG_OP,
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END
  );
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_audit_orders AFTER UPDATE OF status, total_amount, paid_amount ON public.orders FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();
CREATE TRIGGER trg_audit_payments AFTER INSERT OR UPDATE OF is_voided ON public.order_payments FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();
CREATE TRIGGER trg_audit_products AFTER UPDATE OF price, compare_at_price, is_available ON public.products FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();
CREATE TRIGGER trg_audit_cms AFTER UPDATE OF published_config, is_visible ON public.cms_sections FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();
CREATE TRIGGER trg_audit_quotes AFTER UPDATE OF status, total_amount ON public.quotes FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();

-- 6. RPCs TRANSACCIONALES PARA FUNCIONES SENSIBLES DEL PILAR 3
-- ============================================================================

CREATE OR REPLACE FUNCTION public.approve_or_deny_order(
  p_order_id UUID,
  p_decision TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_order public.orders;
BEGIN
  IF NOT public.has_permission('orders:approve_deny') THEN
    RAISE EXCEPTION 'Permiso denegado: requiere orders:approve_deny';
  END IF;

  IF p_decision NOT IN ('approved', 'denied') THEN
    RAISE EXCEPTION 'DecisiÃ³n invÃ¡lida: use approved o denied';
  END IF;

  UPDATE public.orders
  SET status = p_decision,
      denial_reason = CASE WHEN p_decision = 'denied' THEN p_reason ELSE NULL END
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido no encontrado'; END IF;
  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_order_payment(
  p_order_id UUID,
  p_amount NUMERIC,
  p_method TEXT,
  p_reference TEXT DEFAULT NULL,
  p_paid_at TIMESTAMPTZ DEFAULT NOW(),
  p_notes TEXT DEFAULT NULL
)
RETURNS public.order_payments
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_payment public.order_payments;
  v_order_status TEXT;
BEGIN
  IF NOT public.has_permission('finance:record_payment') THEN
    RAISE EXCEPTION 'Permiso denegado: requiere finance:record_payment';
  END IF;

  INSERT INTO public.order_payments (
    order_id, amount, payment_method, reference_number, paid_at, recorded_by, notes
  ) VALUES (
    p_order_id, p_amount, p_method, p_reference, COALESCE(p_paid_at, NOW()), auth.uid(), p_notes
  ) RETURNING * INTO v_payment;

  -- Si estaba pendiente o aprobado, al recibir primer abono pasa a Confirmado
  SELECT status INTO v_order_status FROM public.orders WHERE id = p_order_id;
  IF v_order_status IN ('pending_review', 'approved') THEN
    UPDATE public.orders SET status = 'confirmed' WHERE id = p_order_id;
  END IF;

  RETURN v_payment;
END;
$$;

CREATE OR REPLACE FUNCTION public.void_order_payment(
  p_payment_id UUID,
  p_reason TEXT
)
RETURNS public.order_payments
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_payment public.order_payments;
BEGIN
  IF NOT public.has_permission('finance:void_payment') THEN
    RAISE EXCEPTION 'Permiso denegado: requiere finance:void_payment';
  END IF;
  IF COALESCE(TRIM(p_reason), '') = '' THEN
    RAISE EXCEPTION 'Debe indicar un motivo obligatorio para anular un pago';
  END IF;

  UPDATE public.order_payments
  SET is_voided = TRUE,
      void_reason = p_reason,
      voided_by = auth.uid(),
      voided_at = NOW()
  WHERE id = p_payment_id AND is_voided = FALSE
  RETURNING * INTO v_payment;

  IF NOT FOUND THEN RAISE EXCEPTION 'Pago no encontrado o ya anulado'; END IF;
  RETURN v_payment;
END;
$$;

CREATE OR REPLACE FUNCTION public.convert_quote_to_order(
  p_quote_id UUID,
  p_initial_status TEXT DEFAULT 'confirmed'
)
RETURNS public.orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_quote public.quotes;
  v_order public.orders;
  v_item RECORD;
  v_new_order_item_id UUID;
BEGIN
  IF NOT public.has_permission('quotes:convert_order') THEN
    RAISE EXCEPTION 'Permiso denegado: requiere quotes:convert_order';
  END IF;

  SELECT * INTO v_quote FROM public.quotes WHERE id = p_quote_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'CotizaciÃ³n no encontrada'; END IF;
  IF v_quote.status = 'converted' THEN RAISE EXCEPTION 'Esta cotizaciÃ³n ya fue convertida en pedido'; END IF;

  INSERT INTO public.orders (
    customer_id,
    customer_name_snapshot,
    customer_phone_snapshot,
    source_quote_id,
    event_type,
    event_date,
    event_time,
    guest_count,
    has_catering_mobilization,
    event_location_notes,
    status,
    apply_isv,
    subtotal,
    tax_isv,
    total_amount,
    balance_due,
    notes,
    is_test_order,
    created_by
  ) VALUES (
    v_quote.customer_id,
    v_quote.customer_name_snapshot,
    COALESCE(v_quote.customer_phone_snapshot, ''),
    v_quote.id,
    v_quote.event_type,
    COALESCE(v_quote.event_date, CURRENT_DATE + 3),
    COALESCE(v_quote.event_time, '12:00:00'::time),
    v_quote.guest_count,
    v_quote.has_catering_mobilization,
    v_quote.event_location_notes,
    p_initial_status,
    v_quote.apply_isv,
    v_quote.subtotal,
    v_quote.isv_amount,
    v_quote.total_amount,
    v_quote.total_amount,
    COALESCE(v_quote.event_title || ' â€” ', '') || COALESCE(v_quote.terms_notes, ''),
    v_quote.is_test_quote,
    auth.uid()
  ) RETURNING * INTO v_order;

  -- Copiar Ã­tems respetando exactamente precios personalizados (unit_price_override)
  FOR v_item IN SELECT * FROM public.quote_items WHERE quote_id = v_quote.id ORDER BY sort_order ASC LOOP
    INSERT INTO public.order_items (
      order_id,
      product_id,
      source_quote_item_id,
      item_name_snapshot,
      item_kind,
      is_custom_item,
      servings_pax,
      quantity,
      unit_price,
      line_total,
      notes
    ) VALUES (
      v_order.id,
      v_item.product_id,
      v_item.id,
      v_item.custom_name,
      v_item.section_group,
      v_item.is_custom_item,
      v_item.servings_pax,
      v_item.quantity,
      v_item.unit_price_override,
      v_item.line_total,
      v_item.description
    ) RETURNING id INTO v_new_order_item_id;

    -- Crear unidad en KDS por cada Ã­tem convertido
    INSERT INTO public.kitchen_production_units (
      order_id, order_item_id, event_date, event_time, order_code, customer_name_snapshot,
      unit_key, unit_label, tray_size_label, category, tray_index, tray_total_for_item, is_test_unit
    ) VALUES (
      v_order.id,
      v_new_order_item_id,
      v_order.event_date,
      v_order.event_time,
      v_order.order_code,
      v_order.customer_name_snapshot,
      LOWER(REGEXP_REPLACE(v_item.custom_name, '[^a-zA-Z0-9]+', '_', 'g')) || '__' || COALESCE(v_item.pricing_unit, 'unidad'),
      v_item.custom_name || ' (' || v_item.quantity::TEXT || ' ' || v_item.pricing_unit || ')',
      v_item.pricing_unit,
      CASE WHEN v_item.section_group ILIKE '%logÃ­stica%' THEN 'logistica' ELSE 'corporativo' END,
      1,
      1,
      v_order.is_test_order
    );
  END LOOP;

  UPDATE public.quotes SET status = 'converted' WHERE id = v_quote.id;
  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.toggle_kds_unit(
  p_unit_id UUID,
  p_is_served BOOLEAN
)
RETURNS public.kitchen_production_units
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_unit public.kitchen_production_units;
  v_total INT;
  v_served INT;
BEGIN
  IF NOT public.has_permission('kds:update_status') THEN
    RAISE EXCEPTION 'Permiso denegado: requiere kds:update_status';
  END IF;

  UPDATE public.kitchen_production_units
  SET is_served = p_is_served,
      served_at = CASE WHEN p_is_served THEN NOW() ELSE NULL END,
      served_by = CASE WHEN p_is_served THEN auth.uid() ELSE NULL END
  WHERE id = p_unit_id
  RETURNING * INTO v_unit;

  IF NOT FOUND THEN RAISE EXCEPTION 'Unidad KDS no encontrada'; END IF;

  SELECT COUNT(*), COUNT(*) FILTER (WHERE is_served = TRUE)
  INTO v_total, v_served
  FROM public.kitchen_production_units
  WHERE order_id = v_unit.order_id;

  UPDATE public.orders
  SET kitchen_status = CASE
        WHEN v_served = 0 THEN 'pending'
        WHEN v_served < v_total THEN 'in_progress'
        ELSE 'ready'
      END,
      status = CASE
        WHEN v_served = v_total AND status IN ('confirmed', 'in_preparation') THEN 'ready'
        WHEN v_served > 0 AND status = 'confirmed' THEN 'in_preparation'
        ELSE status
      END
  WHERE id = v_unit.order_id;

  RETURN v_unit;
END;
$$;

-- Limpieza segura de datos de prueba (solo para Cuenta Desarrollador/Pruebas)
CREATE OR REPLACE FUNCTION public.clean_sandbox_data(p_confirm_phrase TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_orders_deleted INT;
  v_quotes_deleted INT;
BEGIN
  IF NOT public.is_sandbox_superadmin() THEN
    RAISE EXCEPTION 'AcciÃ³n exclusiva de la Cuenta de Pruebas (Sandbox Superadmin)';
  END IF;
  IF p_confirm_phrase <> 'LIMPIAR PRUEBAS' THEN
    RAISE EXCEPTION 'Frase de confirmaciÃ³n incorrecta';
  END IF;

  DELETE FROM public.orders WHERE is_test_order = TRUE;
  GET DIAGNOSTICS v_orders_deleted = ROW_COUNT;

  DELETE FROM public.quotes WHERE is_test_quote = TRUE;
  GET DIAGNOSTICS v_quotes_deleted = ROW_COUNT;

  RETURN jsonb_build_object(
    'orders_deleted', v_orders_deleted,
    'quotes_deleted', v_quotes_deleted
  );
END;
$$;
-- ============================================================================
-- La Sopota Eventos â€” Seed Inicial Completo (Idempotente)
-- 1. Roles y 22 Permisos RBAC
-- 2. ConfiguraciÃ³n Global (+504 9808-7101) y CMS Estilo Shopify Inicial
-- 3. Los 4 CatÃ¡logos Oficiales 100% Exactos + Reglas de Venta + Landings
-- ============================================================================

-- 1. ROLES Y PERMISOS GRANULARES
-- ============================================================================
INSERT INTO public.roles (code, name, description, is_system) VALUES
  ('superadmin', 'Administrador General', 'Control total de todos los mÃ³dulos, finanzas, permisos y publicaciÃ³n web.', TRUE),
  ('vendedor', 'Vendedor / AtenciÃ³n Comercial', 'Gestiona pedidos, cotizaciones y atenciÃ³n a clientes sin acceso a reportes sensibles ni CMS.', TRUE),
  ('cocinero', 'Cocina / Operaciones KDS', 'Acceso exclusivo al KDS por bandejas, pedidos confirmados e impresiÃ³n de comandas.', TRUE),
  ('finanzas', 'Finanzas y Contabilidad', 'Gestiona abonos, conciliaciÃ³n, cotizaciones y reportes financieros.', TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.permissions (code, module, name, sensitivity, description) VALUES
  ('orders:view', 'Pedidos', 'Ver pedidos y agenda', 'medium', 'Consultar bandeja de pedidos y calendario'),
  ('orders:create_manual', 'Pedidos', 'Crear pedidos manuales', 'medium', 'Registrar pedidos cerrados por WhatsApp'),
  ('orders:approve_deny', 'Pedidos', 'Aprobar o denegar pedidos', 'high', 'Aceptar o rechazar cupo en cocina'),
  ('orders:edit_items', 'Pedidos', 'Editar Ã­tems de pedido', 'high', 'Modificar cantidades o selecciones de un pedido'),
  ('orders:cancel_delete', 'Pedidos', 'Cancelar pedidos', 'critical', 'Cancelar pedidos ya aprobados o confirmados'),
  ('kds:view_production', 'Cocina (KDS)', 'Ver tablero KDS por bandejas', 'medium', 'Consultar bandejas a preparar por fecha'),
  ('kds:update_status', 'Cocina (KDS)', 'Marcar bandejas listas/servidas', 'medium', 'Actualizar checkboxes del KDS en vivo'),
  ('kds:print_comanda', 'Cocina (KDS)', 'Imprimir comandas y hojas', 'low', 'Imprimir formato 80mm o Carta/A4'),
  ('quotes:view_create', 'Cotizaciones', 'Crear y ver cotizaciones', 'medium', 'Armar cotizaciones con Ã­tems de catÃ¡logo o libres'),
  ('quotes:override_price', 'Cotizaciones', 'Editar precios en cotizaciones', 'high', 'Ajustar precios especÃ­ficos por cliente sin alterar catÃ¡logo'),
  ('quotes:export_pdf', 'Cotizaciones', 'Exportar PDF Dual (Oscuro/Blanco)', 'low', 'Descargar propuestas formales en PDF'),
  ('quotes:convert_order', 'Cotizaciones', 'Convertir cotizaciÃ³n a pedido (1 clic)', 'high', 'Transformar cotizaciÃ³n aprobada en pedido oficial'),
  ('finance:view_payments', 'Finanzas', 'Ver historial de abonos', 'high', 'Consultar pagos y saldos pendientes'),
  ('finance:record_payment', 'Finanzas', 'Registrar abonos flexibles', 'critical', 'Registrar pagos parciales o totales con mÃ©todo'),
  ('finance:void_payment', 'Finanzas', 'Anular pagos con auditorÃ­a', 'critical', 'Anular pagos errÃ³neos dejando rastro inmutable'),
  ('finance:view_reports', 'Finanzas', 'Ver y exportar reportes financieros', 'critical', 'Flujo de caja por rango de fechas y cartera'),
  ('catalog:edit_items', 'CatÃ¡logo y Landings', 'Editar menÃºs, reglas y landings', 'high', 'Administrar productos, mÃ­nimos y campaÃ±as'),
  ('catalog:edit_prices', 'CatÃ¡logo y Landings', 'Cambiar precios del catÃ¡logo', 'critical', 'Modificar precios oficiales y recargos'),
  ('cms:edit_draft', 'Editor Web (CMS)', 'Editar borradores de pÃ¡gina pÃºblica', 'medium', 'Subir fotos y editar bloques en borrador'),
  ('cms:publish', 'Editor Web (CMS)', 'Publicar cambios en vivo', 'high', 'Publicar configuraciÃ³n del CMS en la web pÃºblica'),
  ('users:manage_roles', 'Seguridad', 'Administrar usuarios y roles', 'critical', 'Crear cuentas futuras y asignar matriz de permisos'),
  ('audit:view_logs', 'AuditorÃ­a', 'Ver bitÃ¡cora de auditorÃ­a', 'critical', 'Consultar historial inmutable de cambios sensibles')
ON CONFLICT (code) DO NOTHING;

-- Superadmin recibe TODOS los permisos
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r CROSS JOIN public.permissions p WHERE r.code = 'superadmin'
ON CONFLICT DO NOTHING;

-- Plantillas iniciales para roles futuros
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'orders:view', 'orders:create_manual', 'kds:print_comanda', 'quotes:view_create', 'quotes:export_pdf'
) WHERE r.code = 'vendedor' ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'orders:view', 'kds:view_production', 'kds:update_status', 'kds:print_comanda'
) WHERE r.code = 'cocinero' ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'orders:view', 'quotes:view_create', 'quotes:override_price', 'quotes:export_pdf',
  'finance:view_payments', 'finance:record_payment', 'finance:view_reports', 'audit:view_logs'
) WHERE r.code = 'finanzas' ON CONFLICT DO NOTHING;

-- 2. CONFIGURACIÃ“N GLOBAL (+504 9808-7101)
-- ============================================================================
INSERT INTO public.site_settings (
  id, brand_name, catering_brand_name, slogan, footer_slogan,
  whatsapp_number, whatsapp_display, city_location, accent_color, bg_color,
  whatsapp_templates
) VALUES (
  1,
  'La Sopota Eventos',
  'La Sopota Banquetes y Reuniones',
  'Esta Navidad, el Ãºnico trabajo en tu cocina serÃ¡ servir la mesa. Del sazÃ³n se encarga La Sopota.',
  'LA MADRE DE TODAS LAS CENAS NAVIDEÃ‘AS',
  '50498087101',
  '+504 9808-7101',
  'Comayagua, Honduras',
  '#D4AF37',
  '#141311',
  jsonb_build_object(
    'approved_reply', 'Â¡Hola {nombre}! âœ… Confirmamos disponibilidad en La Sopota para tu pedido *{codigo}* del *{fecha}*. Para reservar formalmente tu cupo puedes realizar tu anticipo (sugerido 50%: L. {mitad}) a nuestras cuentas bancarias. Â¡EnvÃ­anos tu comprobante por aquÃ­!',
    'denied_reply', 'Â¡Hola {nombre}! Gracias por escribir a La Sopota. Lamentablemente para el *{fecha}* ya alcanzamos nuestro cupo mÃ¡ximo en cocina ({motivo}). Con gusto podemos ofrecerte otra fecha u horario disponible.'
  )
) ON CONFLICT (id) DO UPDATE SET
  whatsapp_number = EXCLUDED.whatsapp_number,
  whatsapp_display = EXCLUDED.whatsapp_display;

-- 3. CMS ESTILO SHOPIFY INICIAL (PILAR 1 â€” 100% EDITABLE DESDE PILAR 3)
-- ============================================================================
INSERT INTO public.cms_sections (section_key, section_type, label, sort_order, is_visible, draft_config, published_config, published_at) VALUES
(
  'hero_main', 'hero', 'Portada Principal (Hero)', 1, TRUE,
  '{
    "badge": "La Sopota Eventos Â· Todo el AÃ±o",
    "headline": "Esta Navidad, tu Ãºnico trabajo serÃ¡",
    "highlightedText": "servir la mesa.",
    "subtitle": "Banquetes familiares, cenas navideÃ±as, catering corporativo y celebraciones casuales con el sazÃ³n inconfundible de La Sopota.",
    "bgImageUrl": "/media/campana-navidad-2026.jpg",
    "overlayOpacity": 0.65,
    "heightMode": "full",
    "textSize": "xl",
    "primaryCta": { "label": "Armar Mi Pedido", "targetType": "landing", "targetValue": "/c/navidad-2026" },
    "secondaryCta": { "label": "Cotizar Evento por WhatsApp", "targetType": "whatsapp", "targetValue": "Â¡Hola La Sopota Eventos! Me gustarÃ­a cotizar un evento personalizado." }
  }'::jsonb,
  '{
    "badge": "La Sopota Eventos Â· Todo el AÃ±o",
    "headline": "Esta Navidad, tu Ãºnico trabajo serÃ¡",
    "highlightedText": "servir la mesa.",
    "subtitle": "Banquetes familiares, cenas navideÃ±as, catering corporativo y celebraciones casuales con el sazÃ³n inconfundible de La Sopota.",
    "bgImageUrl": "/media/campana-navidad-2026.jpg",
    "overlayOpacity": 0.65,
    "heightMode": "full",
    "textSize": "xl",
    "primaryCta": { "label": "Armar Mi Pedido", "targetType": "landing", "targetValue": "/c/navidad-2026" },
    "secondaryCta": { "label": "Cotizar Evento por WhatsApp", "targetType": "whatsapp", "targetValue": "Â¡Hola La Sopota Eventos! Me gustarÃ­a cotizar un evento personalizado." }
  }'::jsonb,
  NOW()
),
(
  'services_year_round', 'services_grid', 'Servicios Todo el AÃ±o', 2, TRUE,
  '{
    "title": "Nuestros Servicios Todo el AÃ±o",
    "subtitle": "Elige la experiencia perfecta para tu celebraciÃ³n familiar, reuniÃ³n empresarial o evento casual.",
    "columns": 3,
    "cards": [
      { "title": "Reuniones NavideÃ±as", "description": "Cenas personales, combos familiares de 5 a 20 personas, Arma tu Cena y Boquitas.", "badgePrice": "Desde L. 220", "imageUrl": "/media/campana-navidad-2026.jpg", "actionType": "menu", "actionValue": "/menus?tab=navidad-2026" },
      { "title": "Eventos Corporativos y Catering", "description": "Propuesta gastronÃ³mica en loza blanca, montaje cero impacto, mesero ejecutivo y alquileres.", "badgePrice": "Desde L. 250 / p.p.", "imageUrl": "/media/campana-navidad-2026.jpg", "actionType": "menu", "actionValue": "/menus?tab=corporativos" },
      { "title": "Eventos Casuales: Taqueadas y Pupusas", "description": "Tacos con doble tortilla, gringas, barra completa de salsas y pupusas mixtas reciÃ©n hechas.", "badgePrice": "Desde L. 75", "imageUrl": "/media/boquitas-navidenas.jpg", "actionType": "menu", "actionValue": "/menus?tab=eventos-casuales" }
    ]
  }'::jsonb,
  '{
    "title": "Nuestros Servicios Todo el AÃ±o",
    "subtitle": "Elige la experiencia perfecta para tu celebraciÃ³n familiar, reuniÃ³n empresarial o evento casual.",
    "columns": 3,
    "cards": [
      { "title": "Reuniones NavideÃ±as", "description": "Cenas personales, combos familiares de 5 a 20 personas, Arma tu Cena y Boquitas.", "badgePrice": "Desde L. 220", "imageUrl": "/media/campana-navidad-2026.jpg", "actionType": "menu", "actionValue": "/menus?tab=navidad-2026" },
      { "title": "Eventos Corporativos y Catering", "description": "Propuesta gastronÃ³mica en loza blanca, montaje cero impacto, mesero ejecutivo y alquileres.", "badgePrice": "Desde L. 250 / p.p.", "imageUrl": "/media/campana-navidad-2026.jpg", "actionType": "menu", "actionValue": "/menus?tab=corporativos" },
      { "title": "Eventos Casuales: Taqueadas y Pupusas", "description": "Tacos con doble tortilla, gringas, barra completa de salsas y pupusas mixtas reciÃ©n hechas.", "badgePrice": "Desde L. 75", "imageUrl": "/media/boquitas-navidenas.jpg", "actionType": "menu", "actionValue": "/menus?tab=eventos-casuales" }
    ]
  }'::jsonb,
  NOW()
),
(
  'campaign_boquitas', 'campaign_banner', 'CampaÃ±a Boquitas NavideÃ±as', 3, TRUE,
  '{
    "badge": "Complemento Estrella Â· L. 20 c/u",
    "title": "Boquitas NavideÃ±as para tus Celebraciones",
    "description": "Deditos de queso, mini pizzas, catrachitas, rollitos, shots de flan y mÃ¡s. Ideales para abrir tus cenas navideÃ±as o eventos corporativos (mÃ­nimo 25 unidades).",
    "imageUrl": "/media/boquitas-navidenas.jpg",
    "layout": "image-right",
    "ctaLabel": "Armar Bandeja de Boquitas",
    "targetSlug": "/menus?tab=boquitas-navidenas"
  }'::jsonb,
  '{
    "badge": "Complemento Estrella Â· L. 20 c/u",
    "title": "Boquitas NavideÃ±as para tus Celebraciones",
    "description": "Deditos de queso, mini pizzas, catrachitas, rollitos, shots de flan y mÃ¡s. Ideales para abrir tus cenas navideÃ±as o eventos corporativos (mÃ­nimo 25 unidades).",
    "imageUrl": "/media/boquitas-navidenas.jpg",
    "layout": "image-right",
    "ctaLabel": "Armar Bandeja de Boquitas",
    "targetSlug": "/menus?tab=boquitas-navidenas"
  }'::jsonb,
  NOW()
),
(
  'success_cases_gallery', 'success_cases', 'Casos de Ã‰xito y Eventos', 4, TRUE,
  '{
    "title": "Casos de Ã‰xito",
    "subtitle": "Sube aquÃ­ las fotografÃ­as de tus eventos reales desde el Editor Web para mostrar tu trabajo a nuevos clientes.",
    "columns": 3,
    "imageAspect": "4:3",
    "items": [
      { "id": "case-1", "title": "Banquete NavideÃ±o Familiar", "eventType": "ReuniÃ³n NavideÃ±a", "guestCount": 20, "imageUrl": "/media/campana-navidad-2026.jpg", "quoteText": "Todo llegÃ³ caliente, abundante y sin pasar horas en la cocina." },
      { "id": "case-2", "title": "Mesa de Boquitas de Fin de AÃ±o", "eventType": "Evento Corporativo", "guestCount": 45, "imageUrl": "/media/boquitas-navidenas.jpg", "quoteText": "PresentaciÃ³n impecable para nuestra celebraciÃ³n de oficina." }
    ]
  }'::jsonb,
  '{
    "title": "Casos de Ã‰xito",
    "subtitle": "Sube aquÃ­ las fotografÃ­as de tus eventos reales desde el Editor Web para mostrar tu trabajo a nuevos clientes.",
    "columns": 3,
    "imageAspect": "4:3",
    "items": [
      { "id": "case-1", "title": "Banquete NavideÃ±o Familiar", "eventType": "ReuniÃ³n NavideÃ±a", "guestCount": 20, "imageUrl": "/media/campana-navidad-2026.jpg", "quoteText": "Todo llegÃ³ caliente, abundante y sin pasar horas en la cocina." },
      { "id": "case-2", "title": "Mesa de Boquitas de Fin de AÃ±o", "eventType": "Evento Corporativo", "guestCount": 45, "imageUrl": "/media/boquitas-navidenas.jpg", "quoteText": "PresentaciÃ³n impecable para nuestra celebraciÃ³n de oficina." }
    ]
  }'::jsonb,
  NOW()
) ON CONFLICT (section_key) DO NOTHING;

-- 4. LOS 4 MENÃšS Y SUS REGLAS DE VENTA DINÃMICAS
-- ============================================================================
INSERT INTO public.menus (slug, name, subtitle, menu_kind, hero_image_url, badge_text, sort_order) VALUES
  ('navidad-2026', 'Reuniones NavideÃ±as 2026', 'Cenas Personales, Combos Familiares (5 a 20 personas) y Arma Tu Cena.', 'seasonal', '/media/campana-navidad-2026.jpg', 'Desde L. 220', 1),
  ('corporativos', 'Reuniones Corporativas y Catering', 'Arma tu evento corporativo con proteÃ­na, 2 guarniciones de alta gama, montaje en loza blanca y logÃ­stica.', 'corporate', '/media/campana-navidad-2026.jpg', 'MÃ­n. 15 invitados', 2),
  ('eventos-casuales', 'Eventos Casuales: Taqueadas y Pupusas', 'Tacos con doble tortilla, gringas, barra completa de salsas y pupusas mixtas.', 'casual', '/media/boquitas-navidenas.jpg', 'Desde L. 75', 3),
  ('boquitas-navidenas', 'Boquitas NavideÃ±as', 'Saladas y dulces a L. 20 c/u para complementar tus celebraciones.', 'boquitas', '/media/boquitas-navidenas.jpg', 'L. 20 c/u Â· MÃ­n. 25', 4)
ON CONFLICT (slug) DO NOTHING;

-- Reglas de venta 100% editables desde Pilar 3
INSERT INTO public.menu_sales_rules (
  menu_id, min_quantity, min_quantity_unit, allow_onsite_service, onsite_threshold_qty,
  onsite_below_threshold_message, onsite_mobilization_notice, short_notice_days, enable_boquitas_upsell, combo_20_tray_label
)
SELECT id, 1, 'unidades', FALSE, NULL,
  'Todos los pedidos navideÃ±os se entregan empacados en bandejas para recoger en local.',
  NULL, 3, TRUE, '1 bandeja de 20 personas / 2 bandejas de 10 personas'
FROM public.menus WHERE slug = 'navidad-2026'
ON CONFLICT (menu_id) DO NOTHING;

INSERT INTO public.menu_sales_rules (
  menu_id, min_quantity, min_quantity_unit, allow_onsite_service, onsite_threshold_qty,
  onsite_below_threshold_message, onsite_mobilization_notice, short_notice_days, enable_boquitas_upsell
)
SELECT id, 15, 'invitados', TRUE, 15,
  'Los menÃºs corporativos con montaje en loza blanca requieren un mÃ­nimo de 15 invitados.',
  'La movilizaciÃ³n hacia el lugar del evento conlleva un costo adicional segÃºn la ubicaciÃ³n (confirmado en tu cotizaciÃ³n formal).',
  3, TRUE
FROM public.menus WHERE slug = 'corporativos'
ON CONFLICT (menu_id) DO NOTHING;

INSERT INTO public.menu_sales_rules (
  menu_id, min_quantity, min_quantity_unit, allow_onsite_service, onsite_threshold_qty,
  onsite_below_threshold_message, onsite_mobilization_notice, short_notice_days, enable_boquitas_upsell
)
SELECT id, 1, 'platos', TRUE, 25,
  'Con menos de 25 platos tu pedido se empaca en bandejas para recoger en casa. Al llegar a 25 platos o mÃ¡s puedes solicitar preparaciÃ³n en el lugar de tu evento.',
  'La preparaciÃ³n en el lugar del evento (25+ platos) incluye un costo adicional por movilizaciÃ³n segÃºn la zona.',
  3, TRUE
FROM public.menus WHERE slug = 'eventos-casuales'
ON CONFLICT (menu_id) DO NOTHING;

INSERT INTO public.menu_sales_rules (
  menu_id, min_quantity, min_quantity_unit, allow_onsite_service, onsite_threshold_qty,
  onsite_below_threshold_message, onsite_mobilization_notice, short_notice_days, enable_boquitas_upsell
)
SELECT id, 25, 'unidades', FALSE, NULL,
  'El pedido mÃ­nimo de Boquitas NavideÃ±as es de 25 unidades (puedes combinar sabores salados y dulces).',
  NULL, 3, FALSE
FROM public.menus WHERE slug = 'boquitas-navidenas'
ON CONFLICT (menu_id) DO NOTHING;

-- 5. CATEGORÃAS Y PRODUCTOS OFICIALES (SEED COMPLETO EN BLOQUE DO)
-- ============================================================================
DO $$
DECLARE
  m_nav UUID; m_corp UUID; m_cas UUID; m_boq UUID;
  c_pers UUID; c_comb5 UUID; c_combG UUID; c_carnes UUID; c_guarn UUID; c_extras UUID;
  c_cp_prot UUID; c_cp_guarn UUID; c_cp_comp UUID; c_cp_log UUID;
  c_taq UUID; c_pup UUID;
  c_boq_sal UUID; c_boq_dul UUID;
BEGIN
  SELECT id INTO m_nav FROM public.menus WHERE slug = 'navidad-2026';
  SELECT id INTO m_corp FROM public.menus WHERE slug = 'corporativos';
  SELECT id INTO m_cas FROM public.menus WHERE slug = 'eventos-casuales';
  SELECT id INTO m_boq FROM public.menus WHERE slug = 'boquitas-navidenas';

  -- CategorÃ­as NavideÃ±as
  INSERT INTO public.menu_categories (menu_id, slug, name, category_kind, sort_order) VALUES
    (m_nav, 'cenas-personales', 'Cenas Personales (Bandeja Individual)', 'personal', 1),
    (m_nav, 'combos-5-personas', 'Combos Familiares â€” Para 5 Personas', 'combo', 2),
    (m_nav, 'combos-grupos-grandes', 'Combos Familiares â€” Grupos Grandes (10, 15 y 20 personas)', 'combo', 3),
    (m_nav, 'arma-tu-cena-carnes', 'Arma Tu Cena â€” Platos Fuertes Individuales', 'a_la_carte', 4),
    (m_nav, 'arma-tu-cena-guarniciones', 'Arma Tu Cena â€” Guarniciones por TamaÃ±o', 'a_la_carte', 5),
    (m_nav, 'arma-tu-cena-extras', 'Complementos Extras', 'a_la_carte', 6)
  ON CONFLICT (menu_id, slug) DO NOTHING;

  SELECT id INTO c_pers FROM public.menu_categories WHERE menu_id = m_nav AND slug = 'cenas-personales';
  SELECT id INTO c_comb5 FROM public.menu_categories WHERE menu_id = m_nav AND slug = 'combos-5-personas';
  SELECT id INTO c_combG FROM public.menu_categories WHERE menu_id = m_nav AND slug = 'combos-grupos-grandes';
  SELECT id INTO c_carnes FROM public.menu_categories WHERE menu_id = m_nav AND slug = 'arma-tu-cena-carnes';
  SELECT id INTO c_guarn FROM public.menu_categories WHERE menu_id = m_nav AND slug = 'arma-tu-cena-guarniciones';
  SELECT id INTO c_extras FROM public.menu_categories WHERE menu_id = m_nav AND slug = 'arma-tu-cena-extras';

  -- Cenas Personales (L. 220, L. 300, L. 400)
  INSERT INTO public.products (menu_id, category_id, sku, name, description, pricing_unit, servings_pax, price, includes_summary, sort_order) VALUES
    (m_nav, c_pers, 'NAV-PERS-CLASICA', 'Bandeja Personal "La ClÃ¡sica" (Ave)', 'PorciÃ³n abundante en bandeja individual.', 'bandeja', 1, 220.00, '["Cuarto de Pollo horneado tradicional","Arroz con vegetales","Ensalada de papas tradicional","Ensalada de lechuga","1 Panecillo"]'::jsonb, 1),
    (m_nav, c_pers, 'NAV-PERS-TRADICIONAL', 'Bandeja Personal "La Tradicional" (Cerdo)', 'Medallones jugosos de pierna horneada en bandeja individual.', 'bandeja', 1, 300.00, '["Medallones de Pierna horneada (8 a 10 onzas)","Arroz amarillo","Ensalada de papas tradicional","Ensalada de lechuga","1 Panecillo"]'::jsonb, 2),
    (m_nav, c_pers, 'NAV-PERS-MIXTA', 'Bandeja Personal "La Sopota Mixta"', 'Para los que comen fuerte: pierna + pollo y guarniciones navideÃ±as.', 'bandeja', 1, 400.00, '["PorciÃ³n de Pierna horneada y PorciÃ³n de Pollo horneado","Arroz navideÃ±o (con almendra y tocino)","Ensalada de papa navideÃ±a","Ensalada de lechuga","1 Panecillo"]'::jsonb, 3)
  ON CONFLICT (sku) DO NOTHING;

  -- Combos Familiares (5, 10, 15, 20 personas)
  INSERT INTO public.products (menu_id, category_id, sku, name, description, pricing_unit, servings_pax, compare_at_price, price, includes_summary, sort_order) VALUES
    (m_nav, c_comb5, 'NAV-CMB5-NOCHEBUENA', 'Nochebuena ClÃ¡sica (Ave)', 'Ideal para 5 personas. Elige 3 guarniciones a tu gusto.', 'combo', 5, 900.00, 840.00, '["1 Pollo horneado tradicional (4 a 6 libras)","3 Guarniciones a elegir (para 5 personas)","5 Panecillos"]'::jsonb, 1),
    (m_nav, c_comb5, 'NAV-CMB5-TRADICION', 'TradiciÃ³n HondureÃ±a (Cerdo)', 'El clÃ¡sico de clÃ¡sicos con pierna horneada para 5 personas.', 'combo', 5, 1755.00, 1590.00, '["1 Bandeja de Pierna horneada (5 libras)","3 Guarniciones a elegir (para 5 personas)","5 Panecillos"]'::jsonb, 2),
    (m_nav, c_comb5, 'NAV-CMB5-BUENGUSTO', 'El Buen Gusto (Cerdo Especial)', 'Elige Lomo relleno o Costilla BBQ (5 libras) para 5 personas.', 'combo', 5, 1900.00, 1750.00, '["1 Bandeja a elegir: Lomo relleno o Costilla BBQ (5 libras)","3 Guarniciones a elegir (para 5 personas)","5 Panecillos"]'::jsonb, 3),
    (m_nav, c_comb5, 'NAV-CMB5-DUOFESTIVO', 'DÃºo Festivo (Mixto Abundante)', 'Pierna horneada + Pollo horneado para 5 personas.', 'combo', 5, 2100.00, 1950.00, '["1 Bandeja de Pierna horneada (5 libras)","1 Pollo horneado tradicional (4 a 6 libras)","3 Guarniciones a elegir (para 5 personas)","5 Panecillos"]'::jsonb, 4),
    (m_nav, c_combG, 'NAV-CMB10-GRANMESA', 'La Gran Mesa (Para 10 personas - Mixto)', 'Banquete mixto abundante para 10 personas.', 'combo', 10, 2630.00, 2390.00, '["1 Bandeja de Pierna horneada (5 libras)","1 Pollo horneado Grande (6 a 8 libras)","3 Guarniciones a elegir (para 10 personas)","10 Panecillos"]'::jsonb, 1),
    (m_nav, c_combG, 'NAV-CMB15-BANQUETE', 'Banquete Familiar (Para 15 personas - Mixto)', '2 bandejas de cerdo combinables + Pollo grande para 15 personas.', 'combo', 15, 3935.00, 3750.00, '["2 Bandejas a elegir (mezcla permitida): Pierna horneada o Costilla tradicional (10 libras total)","1 Pollo horneado Grande (6 a 8 libras)","3 Guarniciones a elegir (para 15 personas)","15 Panecillos"]'::jsonb, 2),
    (m_nav, c_combG, 'NAV-CMB20-FINANIO', 'Fiesta de Fin de AÃ±o (Para 20 personas - Mixto)', 'Nuestro gran banquete para 20 personas con 2 bandejas combinables y 2 pollos grandes.', 'combo', 20, 4920.00, 4700.00, '["2 Bandejas a elegir (mezcla permitida): Pierna horneada o Costilla tradicional (10 libras total)","2 Pollos horneados Grandes (6 a 8 libras cada uno)","3 Guarniciones a elegir (para 20 personas)","20 Panecillos"]'::jsonb, 3)
  ON CONFLICT (sku) DO NOTHING;

  -- Platos Fuertes Individuales (Arma Tu Cena)
  INSERT INTO public.products (menu_id, category_id, sku, name, pricing_unit, servings_pax, price, sort_order) VALUES
    (m_nav, c_carnes, 'NAV-CARNE-PIERNA', 'Pierna horneada (Bandeja 5 libras)', 'bandeja', 5, 980.00, 1),
    (m_nav, c_carnes, 'NAV-CARNE-COSTILLA', 'Costilla tradicional (Bandeja 5 libras)', 'bandeja', 5, 1010.00, 2),
    (m_nav, c_carnes, 'NAV-CARNE-COSTILLABBQ', 'Costilla BBQ (Bandeja 5 libras)', 'bandeja', 5, 1065.00, 3),
    (m_nav, c_carnes, 'NAV-CARNE-LOMO', 'Lomo relleno (Bandeja 5 libras)', 'bandeja', 5, 1125.00, 4),
    (m_nav, c_carnes, 'NAV-AVE-POLLO-46', 'Pollo horneado tradicional (4 a 6 libras)', 'unidad', 5, 345.00, 5),
    (m_nav, c_carnes, 'NAV-AVE-POLLO-68', 'Pollo horneado tradicional Grande (6 a 8 libras)', 'unidad', 8, 520.00, 6),
    (m_nav, c_carnes, 'NAV-AVE-POLLORELL-46', 'Pollo horneado tradicional relleno (4 a 6 libras)', 'unidad', 5, 460.00, 7),
    (m_nav, c_carnes, 'NAV-AVE-POLLORELL-68', 'Pollo horneado tradicional relleno Grande (6 a 8 libras)', 'unidad', 8, 690.00, 8)
  ON CONFLICT (sku) DO NOTHING;

  -- Guarniciones Individuales (Arma Tu Cena â€” 5, 10 y 15 personas)
  INSERT INTO public.products (menu_id, category_id, sku, name, description, pricing_unit, servings_pax, price, sort_order) VALUES
    -- Arroces
    (m_nav, c_guarn, 'NAV-G-ARROZ-AMA-5', 'Arroz amarillo (5 personas)', 'Arroces', 'bandeja', 5, 210.00, 1),
    (m_nav, c_guarn, 'NAV-G-ARROZ-AMA-10', 'Arroz amarillo (10 personas)', 'Arroces', 'bandeja', 10, 315.00, 2),
    (m_nav, c_guarn, 'NAV-G-ARROZ-AMA-15', 'Arroz amarillo (15 personas)', 'Arroces', 'bandeja', 15, 420.00, 3),
    (m_nav, c_guarn, 'NAV-G-ARROZ-VEG-5', 'Arroz con vegetales (5 personas)', 'Arroces', 'bandeja', 5, 265.00, 4),
    (m_nav, c_guarn, 'NAV-G-ARROZ-VEG-10', 'Arroz con vegetales (10 personas)', 'Arroces', 'bandeja', 10, 370.00, 5),
    (m_nav, c_guarn, 'NAV-G-ARROZ-VEG-15', 'Arroz con vegetales (15 personas)', 'Arroces', 'bandeja', 15, 475.00, 6),
    (m_nav, c_guarn, 'NAV-G-ARROZ-NAV-5', 'Arroz navideÃ±o â€” almendra y tocino (5 personas)', 'Arroces', 'bandeja', 5, 330.00, 7),
    (m_nav, c_guarn, 'NAV-G-ARROZ-NAV-10', 'Arroz navideÃ±o â€” almendra y tocino (10 personas)', 'Arroces', 'bandeja', 10, 440.00, 8),
    (m_nav, c_guarn, 'NAV-G-ARROZ-NAV-15', 'Arroz navideÃ±o â€” almendra y tocino (15 personas)', 'Arroces', 'bandeja', 15, 550.00, 9),
    -- Ensaladas Frescas
    (m_nav, c_guarn, 'NAV-G-ENS-LECH-5', 'Ensalada de lechuga tradicional (5 personas)', 'Ensaladas Frescas', 'bandeja', 5, 210.00, 10),
    (m_nav, c_guarn, 'NAV-G-ENS-LECH-10', 'Ensalada de lechuga tradicional (10 personas)', 'Ensaladas Frescas', 'bandeja', 10, 315.00, 11),
    (m_nav, c_guarn, 'NAV-G-ENS-LECH-15', 'Ensalada de lechuga tradicional (15 personas)', 'Ensaladas Frescas', 'bandeja', 15, 420.00, 12),
    (m_nav, c_guarn, 'NAV-G-ENS-COD-5', 'Ensalada de coditos con jamÃ³n y queso (5 personas)', 'Ensaladas Frescas', 'bandeja', 5, 330.00, 13),
    (m_nav, c_guarn, 'NAV-G-ENS-COD-10', 'Ensalada de coditos con jamÃ³n y queso (10 personas)', 'Ensaladas Frescas', 'bandeja', 10, 440.00, 14),
    (m_nav, c_guarn, 'NAV-G-ENS-COD-15', 'Ensalada de coditos con jamÃ³n y queso (15 personas)', 'Ensaladas Frescas', 'bandeja', 15, 550.00, 15),
    (m_nav, c_guarn, 'NAV-G-ENS-TORN-5', 'Ensalada de tornillos con brÃ³coli y tocino (5 personas)', 'Ensaladas Frescas', 'bandeja', 5, 330.00, 16),
    (m_nav, c_guarn, 'NAV-G-ENS-TORN-10', 'Ensalada de tornillos con brÃ³coli y tocino (10 personas)', 'Ensaladas Frescas', 'bandeja', 10, 440.00, 17),
    (m_nav, c_guarn, 'NAV-G-ENS-TORN-15', 'Ensalada de tornillos con brÃ³coli y tocino (15 personas)', 'Ensaladas Frescas', 'bandeja', 15, 550.00, 18),
    (m_nav, c_guarn, 'NAV-G-ENS-WALD-5', 'Ensalada Waldorf â€” manzana, uva, frutos secos (5 personas)', 'Ensaladas Frescas', 'bandeja', 5, 385.00, 19),
    (m_nav, c_guarn, 'NAV-G-ENS-WALD-10', 'Ensalada Waldorf â€” manzana, uva, frutos secos (10 personas)', 'Ensaladas Frescas', 'bandeja', 10, 495.00, 20),
    (m_nav, c_guarn, 'NAV-G-ENS-WALD-15', 'Ensalada Waldorf â€” manzana, uva, frutos secos (15 personas)', 'Ensaladas Frescas', 'bandeja', 15, 605.00, 21),
    -- Papas y Vegetales
    (m_nav, c_guarn, 'NAV-G-PAPA-TRAD-5', 'Ensalada de papas tradicional (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 210.00, 22),
    (m_nav, c_guarn, 'NAV-G-PAPA-TRAD-10', 'Ensalada de papas tradicional (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 315.00, 23),
    (m_nav, c_guarn, 'NAV-G-PAPA-TRAD-15', 'Ensalada de papas tradicional (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 420.00, 24),
    (m_nav, c_guarn, 'NAV-G-PURE-5', 'PurÃ© de papas cremoso con gravy (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 265.00, 25),
    (m_nav, c_guarn, 'NAV-G-PURE-10', 'PurÃ© de papas cremoso con gravy (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 370.00, 26),
    (m_nav, c_guarn, 'NAV-G-PURE-15', 'PurÃ© de papas cremoso con gravy (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 475.00, 27),
    (m_nav, c_guarn, 'NAV-G-PAPA-NAV-5', 'Ensalada de papa navideÃ±a con manzana (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 275.00, 28),
    (m_nav, c_guarn, 'NAV-G-PAPA-NAV-10', 'Ensalada de papa navideÃ±a con manzana (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 385.00, 29),
    (m_nav, c_guarn, 'NAV-G-PAPA-NAV-15', 'Ensalada de papa navideÃ±a con manzana (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 495.00, 30),
    (m_nav, c_guarn, 'NAV-G-PAPA-GRAT-5', 'Papas gratinadas 3 quesos (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 330.00, 31),
    (m_nav, c_guarn, 'NAV-G-PAPA-GRAT-10', 'Papas gratinadas 3 quesos (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 440.00, 32),
    (m_nav, c_guarn, 'NAV-G-PAPA-GRAT-15', 'Papas gratinadas 3 quesos (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 550.00, 33),
    (m_nav, c_guarn, 'NAV-G-VEG-VAP-5', 'Vegetales mixtos al vapor (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 265.00, 34),
    (m_nav, c_guarn, 'NAV-G-VEG-VAP-10', 'Vegetales mixtos al vapor (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 370.00, 35),
    (m_nav, c_guarn, 'NAV-G-VEG-VAP-15', 'Vegetales mixtos al vapor (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 475.00, 36),
    (m_nav, c_guarn, 'NAV-G-VEG-BROC-5', 'Vegetales en crema de brÃ³coli (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 330.00, 37),
    (m_nav, c_guarn, 'NAV-G-VEG-BROC-10', 'Vegetales en crema de brÃ³coli (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 440.00, 38),
    (m_nav, c_guarn, 'NAV-G-VEG-BROC-15', 'Vegetales en crema de brÃ³coli (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 550.00, 39),
    (m_nav, c_guarn, 'NAV-G-VEG-HONG-5', 'Vegetales en crema de hongos (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 330.00, 40),
    (m_nav, c_guarn, 'NAV-G-VEG-HONG-10', 'Vegetales en crema de hongos (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 440.00, 41),
    (m_nav, c_guarn, 'NAV-G-VEG-HONG-15', 'Vegetales en crema de hongos (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 550.00, 42)
  ON CONFLICT (sku) DO NOTHING;

  -- Extras NavideÃ±os
  INSERT INTO public.products (menu_id, category_id, sku, name, pricing_unit, price, sort_order) VALUES
    (m_nav, c_extras, 'NAV-EXT-PANECILLO', 'Panecillo', 'unidad', 5.00, 1),
    (m_nav, c_extras, 'NAV-EXT-TORTILLA', 'Tortillas', 'unidad', 2.00, 2),
    (m_nav, c_extras, 'NAV-EXT-GRAVY', 'Gravy', 'unidad', 40.00, 3),
    (m_nav, c_extras, 'NAV-EXT-ADEREZO', 'Aderezo de la casa', 'unidad', 40.00, 4)
  ON CONFLICT (sku) DO NOTHING;

  -- CategorÃ­as y Productos Corporativos ("Arma Tu Evento Corporativo")
  INSERT INTO public.menu_categories (menu_id, slug, name, category_kind, sort_order) VALUES
    (m_corp, 'proteinas-corporativas', 'I. MenÃº Principal â€” ProteÃ­na por Invitado (Incluye 2 Guarniciones y Loza Blanca)', 'protein_pp', 1),
    (m_corp, 'guarniciones-corporativas', 'Guarniciones de Alta Gama (Elegir 2 Incluidas)', 'side_included', 2),
    (m_corp, 'complementos-corporativos', 'II. Complementos Opcionales (Por Persona)', 'complement_pp', 3),
    (m_corp, 'logistica-corporativa', 'III. LogÃ­stica, Montaje y Alquileres', 'logistics', 4)
  ON CONFLICT (menu_id, slug) DO NOTHING;

  SELECT id INTO c_cp_prot FROM public.menu_categories WHERE menu_id = m_corp AND slug = 'proteinas-corporativas';
  SELECT id INTO c_cp_guarn FROM public.menu_categories WHERE menu_id = m_corp AND slug = 'guarniciones-corporativas';
  SELECT id INTO c_cp_comp FROM public.menu_categories WHERE menu_id = m_corp AND slug = 'complementos-corporativos';
  SELECT id INTO c_cp_log FROM public.menu_categories WHERE menu_id = m_corp AND slug = 'logistica-corporativa';

  INSERT INTO public.products (menu_id, category_id, sku, name, description, pricing_unit, price, sort_order) VALUES
    (m_corp, c_cp_prot, 'CORP-PROT-POLLO', 'Suprema de Pollo (Crema de Quesos con Espinaca o Crema de ChampiÃ±ones)', 'Pechuga tierna baÃ±ada en la salsa caliente de su preferencia + 2 guarniciones + vajilla de loza blanca.', 'persona', 250.00, 1),
    (m_corp, c_cp_prot, 'CORP-PROT-CERDO', 'Medallones de Cerdo con Glaseado de Durazno y Romero', 'Corte magro baÃ±ado en reducciÃ³n brillante y agridulce + 2 guarniciones + vajilla de loza blanca.', 'persona', 280.00, 2),
    (m_corp, c_cp_prot, 'CORP-PROT-RES', 'Lomo de Res en Salsa de Vino Tinto y ChampiÃ±ones', 'MedallÃ³n de res premium sellado y baÃ±ado en reducciÃ³n de vino tinto + 2 guarniciones + vajilla de loza blanca.', 'persona', 350.00, 3),
    (m_corp, c_cp_guarn, 'CORP-GUARN-PURE', 'PurÃ© de Papa Sedoso con crujiente de tocino premium y cebollÃ­n', 'Incluida en el menÃº principal.', 'persona', 0.00, 1),
    (m_corp, c_cp_guarn, 'CORP-GUARN-WALDORF', 'Ensalada Waldorf Ejecutiva (manzanas verdes, uvas, apio y nueces)', 'Incluida en el menÃº principal.', 'persona', 0.00, 2),
    (m_corp, c_cp_guarn, 'CORP-GUARN-VERDOR', 'Ensalada de Verdor Fresco (tomates cherry, almendras y vinagreta miel-mostaza)', 'Incluida en el menÃº principal.', 'persona', 0.00, 3),
    (m_corp, c_cp_guarn, 'CORP-GUARN-PILAF', 'Arroz Pilaf a las Finas Hierbas con almendras fileteadas tostadas', 'Incluida en el menÃº principal.', 'persona', 0.00, 4),
    (m_corp, c_cp_guarn, 'CORP-GUARN-MILHOJAS', 'Milhojas de Papa (Gratin Dauphinois) con crema y queso gruyer', 'Incluida en el menÃº principal.', 'persona', 0.00, 5),
    (m_corp, c_cp_comp, 'CORP-COMP-QUESOS', 'Mini Tabla de Quesos Individual (Bienvenida)', 'Quesos madurados, jamÃ³n curado, nueces y jalea artesanal.', 'persona', 200.00, 1),
    (m_corp, c_cp_comp, 'CORP-COMP-CHEESECAKE', 'Shots de Cheesecake de MaracuyÃ¡', 'Postre sedoso con coulis vibrante servido en vaso cristalino.', 'persona', 90.00, 2),
    (m_corp, c_cp_comp, 'CORP-COMP-TORREJA', 'Torreja Tradicional Ejecutiva', 'PresentaciÃ³n estructurada baÃ±ada en crema de leche y especias cÃ¡lidas.', 'persona', 60.00, 3),
    (m_corp, c_cp_comp, 'CORP-COMP-ARROZLECHE', 'Copa Sedosa de Arroz con Leche', 'Textura ultra cremosa con canela fina y almendra tostada.', 'persona', 60.00, 4),
    (m_corp, c_cp_log, 'CORP-LOG-MESERO', 'AtenciÃ³n de Sala (Mesero Ejecutivo)', 'Montaje previo, servicio sincronizado y desmontaje total bajo protocolo cero impacto.', 'evento', 1000.00, 1),
    (m_corp, c_cp_log, 'CORP-LOG-CRISTALERIA', 'Alquiler de CristalerÃ­a y Mobiliario (A cotizar segÃºn invitados)', 'Copas, vajilla adicional, chafing dishes o mantelerÃ­a.', 'evento', 0.00, 2),
    (m_corp, c_cp_log, 'CORP-LOG-BEBIDAS', 'Refrescos / EstaciÃ³n de Bebidas (A cotizar)', 'Incluir refrescos, agua o bebidas para los invitados.', 'evento', 0.00, 3)
  ON CONFLICT (sku) DO NOTHING;

  -- CategorÃ­as y Productos Eventos Casuales (Taqueadas Platos #1, #2, #3 y Pupusas #4)
  INSERT INTO public.menu_categories (menu_id, slug, name, category_kind, sort_order) VALUES
    (m_cas, 'taqueadas', 'Taqueadas (Doble Tortilla + Barra Completa)', 'taqueada', 1),
    (m_cas, 'pupusas', 'Pupusas Mixtas (ChicharrÃ³n y Quesillo)', 'pupusas', 2)
  ON CONFLICT (menu_id, slug) DO NOTHING;

  SELECT id INTO c_taq FROM public.menu_categories WHERE menu_id = m_cas AND slug = 'taqueadas';
  SELECT id INTO c_pup FROM public.menu_categories WHERE menu_id = m_cas AND slug = 'pupusas';

  INSERT INTO public.products (menu_id, category_id, sku, name, description, pricing_unit, servings_pax, price, includes_summary, sort_order) VALUES
    (m_cas, c_taq, 'CAS-PLATO-1', 'Plato #1 â€” 3 Tacos y 1 Gringa', '1 taco res asado, 1 taco al pastor de cerdo, 1 taco de pollo (doble tortilla) + 1 gringa de carne mixta y quesillo.', 'plato', 1, 170.00, '["1 taco res asado, 1 al pastor cerdo, 1 pollo (doble tortilla)","1 gringa carne mixta y quesillo","Tomate, chile dulce, cebolla, culantrillo, salsas blanca/roja/guacamole, encurtido, jalapeÃ±o toreado, limÃ³n y rÃ¡banos","Incluye platos, servilletas y bolsas para basura"]'::jsonb, 1),
    (m_cas, c_taq, 'CAS-PLATO-2', 'Plato #2 â€” 2 Tacos y 1 Gringa', '2 tacos carne a su elecciÃ³n (doble tortilla) + 1 gringa de carne mixta y quesillo.', 'plato', 1, 140.00, '["2 tacos carne a elecciÃ³n (doble tortilla)","1 gringa carne mixta y quesillo","Barra completa de salsas, guacamole, encurtido, jalapeÃ±o toreado, limÃ³n y rÃ¡banos","Incluye platos, servilletas y bolsas para basura"]'::jsonb, 2),
    (m_cas, c_taq, 'CAS-PLATO-3', 'Plato #3 â€” 3 Tacos', '3 tacos carne a su elecciÃ³n con doble tortilla y barra completa.', 'plato', 1, 130.00, '["3 tacos carne a elecciÃ³n (doble tortilla)","Barra completa de salsas, guacamole, encurtido, jalapeÃ±o toreado, limÃ³n y rÃ¡banos","Incluye platos, servilletas y bolsas para basura"]'::jsonb, 3),
    (m_cas, c_pup, 'CAS-PLATO-4A', 'Plato #4 â€” 2 Pupusas Mixtas', '2 pupusas mixtas de chicharrÃ³n y quesillo reciÃ©n hechas.', 'plato', 1, 75.00, '["2 pupusas mixtas (chicharrÃ³n y quesillo)","Ensalada de repollo, encurtido de la casa, salsa roja y salsa picante","Incluye platos, servilletas y bolsas para basura"]'::jsonb, 1),
    (m_cas, c_pup, 'CAS-PLATO-4B', 'Plato #4 â€” 3 Pupusas Mixtas', '3 pupusas mixtas de chicharrÃ³n y quesillo reciÃ©n hechas.', 'plato', 1, 100.00, '["3 pupusas mixtas (chicharrÃ³n y quesillo)","Ensalada de repollo, encurtido de la casa, salsa roja y salsa picante","Incluye platos, servilletas y bolsas para basura"]'::jsonb, 2)
  ON CONFLICT (sku) DO NOTHING;

  -- CategorÃ­as y Productos Boquitas NavideÃ±as (L. 20 c/u Â· MÃ­n. 25)
  INSERT INTO public.menu_categories (menu_id, slug, name, category_kind, sort_order) VALUES
    (m_boq, 'boquitas-saladas', 'Boquitas Saladas (L. 20 c/u)', 'boquita_salada', 1),
    (m_boq, 'boquitas-dulces', 'Boquitas Dulces (L. 20 c/u)', 'boquita_dulce', 2)
  ON CONFLICT (menu_id, slug) DO NOTHING;

  SELECT id INTO c_boq_sal FROM public.menu_categories WHERE menu_id = m_boq AND slug = 'boquitas-saladas';
  SELECT id INTO c_boq_dul FROM public.menu_categories WHERE menu_id = m_boq AND slug = 'boquitas-dulces';

  INSERT INTO public.products (menu_id, category_id, sku, name, pricing_unit, price, sort_order) VALUES
    (m_boq, c_boq_sal, 'BOQ-DEDITOS', 'Deditos de queso', 'unidad', 20.00, 1),
    (m_boq, c_boq_sal, 'BOQ-ROLL-JAMON', 'Rollito de jamÃ³n y queso', 'unidad', 20.00, 2),
    (m_boq, c_boq_sal, 'BOQ-ROLL-POLLO', 'Rollito de pollo', 'unidad', 20.00, 3),
    (m_boq, c_boq_sal, 'BOQ-EMPANADITA', 'Empanadita de carne', 'unidad', 20.00, 4),
    (m_boq, c_boq_sal, 'BOQ-TAQUITO', 'Taquito', 'unidad', 20.00, 5),
    (m_boq, c_boq_sal, 'BOQ-MINIPIZZA', 'Mini Pizza', 'unidad', 20.00, 6),
    (m_boq, c_boq_sal, 'BOQ-CATRACHITAS', 'Catrachitas', 'unidad', 20.00, 7),
    (m_boq, c_boq_dul, 'BOQ-FLAN', 'Shot de flan', 'unidad', 20.00, 1),
    (m_boq, c_boq_dul, 'BOQ-MOSAICO', 'Gelatina Mosaico', 'unidad', 20.00, 2),
    (m_boq, c_boq_dul, 'BOQ-ARROZLECHE', 'Vasito de Arroz con leche', 'unidad', 20.00, 3)
  ON CONFLICT (sku) DO NOTHING;

  -- Landings de CampaÃ±a iniciales
  INSERT INTO public.campaign_landings (slug, title, headline, subtitle, hero_image_url, cta_label, menu_id) VALUES
    ('navidad-2026', 'MenÃº NavideÃ±o 2026', 'Esta Navidad, tu Ãºnico trabajo serÃ¡ servir la mesa.', 'Cenas personales desde L. 220 y Combos Familiares para 5, 10, 15 y 20 personas.', '/media/campana-navidad-2026.jpg', 'Armar Mi Cena NavideÃ±a', m_nav),
    ('corporativos', 'Eventos Corporativos y Catering', 'Eleva tu reuniÃ³n empresarial con La Sopota Banquetes.', 'MenÃºs desde L. 250 por invitado en vajilla de loza blanca con montaje cero impacto.', '/media/campana-navidad-2026.jpg', 'Armar Mi Evento Corporativo', m_corp),
    ('taqueadas-pupusas', 'Taqueadas y Pupusas para Eventos', 'El sabor favorito de tus celebraciones casuales.', 'Tacos con doble tortilla, gringas y pupusas mixtas reciÃ©n hechas (desde 25 platos en tu evento).', '/media/boquitas-navidenas.jpg', 'Pedir Taqueada o Pupusas', m_cas),
    ('boquitas', 'Boquitas NavideÃ±as', 'Boquitas Saladas y Dulces a solo L. 20 c/u.', 'Arma tu bandeja personalizada a partir de 25 unidades.', '/media/boquitas-navidenas.jpg', 'Elegir Mis Boquitas', m_boq)
  ON CONFLICT (slug) DO NOTHING;
END $$;
