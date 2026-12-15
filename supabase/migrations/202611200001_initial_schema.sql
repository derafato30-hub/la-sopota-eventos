-- ============================================================================
-- La Sopota Eventos — Migración 0001: Esquema Inicial Completo (PostgreSQL 15+)
-- Cubre Pilares 1 (CMS), 2 (Pedidos/Catálogos/Reglas) y 3 (Ops/KDS/Finanzas/PDF/RBAC)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Secuencias para códigos legibles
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

-- Helper genérico para updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 1. RBAC GRANULAR, USUARIOS, ONBOARDING, PUSH Y AUDITORÍA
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
-- 2. CONFIGURACIÓN GLOBAL Y CMS ESTILO SHOPIFY (PILAR 1 — CERO HARDCODING)
-- ============================================================================

CREATE TABLE public.site_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  brand_name TEXT NOT NULL DEFAULT 'La Sopota Eventos',
  catering_brand_name TEXT NOT NULL DEFAULT 'La Sopota Banquetes y Reuniones',
  slogan TEXT NOT NULL DEFAULT 'Esta Navidad, el único trabajo en tu cocina será servir la mesa. Del sazón se encarga La Sopota.',
  footer_slogan TEXT NOT NULL DEFAULT 'LA MADRE DE TODAS LAS CENAS NAVIDEÑAS',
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
-- 3. CATÁLOGOS, REGLAS DE VENTA CONFIGURABLES Y LANDINGS (PILAR 2)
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
  short_notice_message TEXT NOT NULL DEFAULT 'Pedido con menos de 3 días de antelación: quedará sujeto a confirmación de disponibilidad.',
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
  kitchen_bom JSONB NOT NULL DEFAULT '[]'::jsonb, -- receta de bandejas/unidades físicas para KDS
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
  section_group TEXT NOT NULL DEFAULT 'I. Menú Principal',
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

-- Tabla granular de bandejas/unidades físicas para el KDS estilo La Sopota
CREATE TABLE public.kitchen_production_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES public.order_items(id) ON DELETE CASCADE,
  event_date DATE NOT NULL,
  event_time TIME NOT NULL,
  order_code TEXT NOT NULL,
  customer_name_snapshot TEXT NOT NULL,
  unit_key TEXT NOT NULL,         -- ej: 'arroz_navideno__5pax', 'pierna_horneada__5lb', 'tacos_plato_2'
  unit_label TEXT NOT NULL,       -- ej: 'Arroz navideño (Bandeja 5 personas)'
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
