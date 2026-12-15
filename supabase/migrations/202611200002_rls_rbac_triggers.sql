-- ============================================================================
-- La Sopota Eventos — Migración 0002: Seguridad RLS (Deny-by-Default), RBAC,
-- Integridad Financiera, Auditoría Inmutable y RPCs Transaccionales
-- ============================================================================

-- 1. FUNCIONES DE AUTORIZACIÓN RBAC (SECURITY DEFINER)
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

-- Vistas públicas seguras (nunca exponen draft_config ni campos internos)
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

-- 2. ACTIVACIÓN DE RLS EN TODAS LAS TABLAS (DENY-BY-DEFAULT)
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

-- 3. POLÍTICAS PÚBLICAS (SOLO LECTURA DE CATÁLOGO ACTIVO)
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

-- 4. POLÍTICAS PRIVADAS DEL PILAR 3 (PROTEGIDAS POR RBAC)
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

-- RBAC catálogo
CREATE POLICY "auth_read_rbac" ON public.roles FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "auth_read_perms" ON public.permissions FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "auth_read_role_perms" ON public.role_permissions FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "admin_manage_roles" ON public.roles FOR ALL TO authenticated USING (public.has_permission('users:manage_roles')) WITH CHECK (public.has_permission('users:manage_roles'));
CREATE POLICY "admin_manage_role_perms" ON public.role_permissions FOR ALL TO authenticated USING (public.has_permission('users:manage_roles')) WITH CHECK (public.has_permission('users:manage_roles'));

-- Configuración global & CMS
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

-- Catálogo y Reglas de Venta (Escritura solo con permiso)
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

-- 5. TRIGGERS DE INTEGRIDAD FINANCIERA Y AUDITORÍA INMUTABLE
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

-- Impide borrado físico de pagos reales (solo permite cascada al limpiar datos de prueba)
CREATE OR REPLACE FUNCTION public.prevent_real_payment_delete()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_is_test BOOLEAN;
BEGIN
  SELECT is_test_order INTO v_is_test FROM public.orders WHERE id = OLD.order_id;
  IF COALESCE(v_is_test, FALSE) = FALSE THEN
    RAISE EXCEPTION 'Los pagos reales son inmutables y no pueden eliminarse. Use anulación (void_order_payment).';
  END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_prevent_payment_delete
BEFORE DELETE ON public.order_payments
FOR EACH ROW EXECUTE FUNCTION public.prevent_real_payment_delete();

-- Auditoría automática de cambios sensibles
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
    RAISE EXCEPTION 'Decisión inválida: use approved o denied';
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
  IF NOT FOUND THEN RAISE EXCEPTION 'Cotización no encontrada'; END IF;
  IF v_quote.status = 'converted' THEN RAISE EXCEPTION 'Esta cotización ya fue convertida en pedido'; END IF;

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
    COALESCE(v_quote.event_title || ' — ', '') || COALESCE(v_quote.terms_notes, ''),
    v_quote.is_test_quote,
    auth.uid()
  ) RETURNING * INTO v_order;

  -- Copiar ítems respetando exactamente precios personalizados (unit_price_override)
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

    -- Crear unidad en KDS por cada ítem convertido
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
      CASE WHEN v_item.section_group ILIKE '%logística%' THEN 'logistica' ELSE 'corporativo' END,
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
    RAISE EXCEPTION 'Acción exclusiva de la Cuenta de Pruebas (Sandbox Superadmin)';
  END IF;
  IF p_confirm_phrase <> 'LIMPIAR PRUEBAS' THEN
    RAISE EXCEPTION 'Frase de confirmación incorrecta';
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
