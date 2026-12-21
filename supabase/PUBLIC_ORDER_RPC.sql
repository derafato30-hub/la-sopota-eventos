-- ============================================================================
-- La Sopota Eventos — RPC Público Seguro para Pedidos de Clientes (Pilar 2)
-- + Política de borrado de pedidos para administradores (Pilar 3)
-- Ejecutar este script una vez en Supabase -> SQL Editor
-- ============================================================================

-- 1. Permitir a administradores con permiso orders:cancel_delete eliminar pedidos en Supabase
DROP POLICY IF EXISTS "orders_delete" ON public.orders;
CREATE POLICY "orders_delete" ON public.orders
  FOR DELETE TO authenticated
  USING (public.has_permission('orders:cancel_delete'));

-- 2. Función SECURITY DEFINER para que clientes públicos registren su pedido
-- sin exponer lectura de pedidos ni tablas privadas a usuarios anónimos (anon).
CREATE OR REPLACE FUNCTION public.submit_public_order(
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_event_type TEXT,
  p_event_date DATE,
  p_event_time TIME,
  p_guest_count INT DEFAULT NULL,
  p_has_mobilization BOOLEAN DEFAULT FALSE,
  p_location_notes TEXT DEFAULT NULL,
  p_is_short_notice BOOLEAN DEFAULT FALSE,
  p_total_amount NUMERIC DEFAULT 0,
  p_notes TEXT DEFAULT NULL,
  p_source_utm JSONB DEFAULT '{}'::jsonb,
  p_items JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_id UUID;
  v_order_id UUID;
  v_order_code TEXT;
  v_item JSONB;
  v_clean_phone TEXT;
BEGIN
  IF COALESCE(TRIM(p_customer_name), '') = '' OR COALESCE(TRIM(p_customer_phone), '') = '' THEN
    RAISE EXCEPTION 'Nombre y teléfono son obligatorios.';
  END IF;

  v_clean_phone := REGEXP_REPLACE(TRIM(p_customer_phone), '[^0-9+]', '', 'g');

  -- Buscar o crear cliente
  SELECT id INTO v_customer_id
  FROM public.customers
  WHERE phone_whatsapp = v_clean_phone
  LIMIT 1;

  IF v_customer_id IS NULL THEN
    INSERT INTO public.customers (full_name, phone_whatsapp)
    VALUES (TRIM(p_customer_name), v_clean_phone)
    RETURNING id INTO v_customer_id;
  ELSE
    UPDATE public.customers
    SET full_name = TRIM(p_customer_name), updated_at = NOW()
    WHERE id = v_customer_id;
  END IF;

  -- Insertar pedido principal
  INSERT INTO public.orders (
    customer_id,
    customer_name_snapshot,
    customer_phone_snapshot,
    source_utm,
    event_type,
    event_date,
    event_time,
    guest_count,
    has_catering_mobilization,
    event_location_notes,
    status,
    is_short_notice,
    subtotal,
    total_amount,
    paid_amount,
    balance_due,
    payment_status,
    kitchen_status,
    notes,
    is_test_order
  )
  VALUES (
    v_customer_id,
    TRIM(p_customer_name),
    TRIM(p_customer_phone),
    COALESCE(p_source_utm, '{}'::jsonb),
    CASE
      WHEN p_event_type IN ('seasonal', 'corporate', 'casual', 'boquitas', 'custom') THEN p_event_type
      ELSE 'seasonal'
    END,
    p_event_date,
    p_event_time,
    p_guest_count,
    COALESCE(p_has_mobilization, FALSE),
    NULLIF(TRIM(COALESCE(p_location_notes, '')), ''),
    'pending_review',
    COALESCE(p_is_short_notice, FALSE),
    COALESCE(p_total_amount, 0),
    COALESCE(p_total_amount, 0),
    0,
    COALESCE(p_total_amount, 0),
    'unpaid',
    'pending',
    NULLIF(TRIM(COALESCE(p_notes, '')), ''),
    FALSE
  )
  RETURNING id, order_code INTO v_order_id, v_order_code;

  -- Insertar ítems del pedido
  IF jsonb_typeof(p_items) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
      INSERT INTO public.order_items (
        order_id,
        item_name_snapshot,
        item_kind,
        servings_pax,
        quantity,
        unit_price,
        surcharge_total,
        line_total,
        notes
      )
      VALUES (
        v_order_id,
        COALESCE(v_item->>'name', 'Platillo'),
        COALESCE(v_item->>'categoryKind', 'standard'),
        NULLIF(v_item->>'servingsPax', '')::INT,
        GREATEST(1, COALESCE((v_item->>'quantity')::NUMERIC, 1)),
        GREATEST(0, COALESCE((v_item->>'unitPrice')::NUMERIC, 0)),
        GREATEST(0, COALESCE((v_item->>'surchargeTotal')::NUMERIC, 0)),
        GREATEST(0, COALESCE((v_item->>'lineTotal')::NUMERIC, 0)),
        v_item::TEXT
      );
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_code', v_order_code,
    'total_amount', COALESCE(p_total_amount, 0)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_public_order(
  TEXT, TEXT, TEXT, DATE, TIME, INT, BOOLEAN, TEXT, BOOLEAN, NUMERIC, TEXT, JSONB, JSONB
) TO anon, authenticated, service_role;

-- 3. Permitir el borrado en cascada de pagos cuando se elimina el pedido padre completo,
-- manteniendo bloqueado el borrado directo de pagos sueltos sobre pedidos reales existentes.
CREATE OR REPLACE FUNCTION public.prevent_real_payment_delete()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_is_test BOOLEAN;
BEGIN
  SELECT is_test_order INTO v_is_test FROM public.orders WHERE id = OLD.order_id;
  IF NOT FOUND OR COALESCE(v_is_test, FALSE) = TRUE THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Los pagos reales son inmutables y no pueden eliminarse. Use anulación (void_order_payment).';
END;
$$;

-- 4. Función segura para eliminar un pedido completo (incluyendo sus pagos y bandejas KDS)
-- cuando el administrador tiene permiso 'orders:cancel_delete'.
CREATE OR REPLACE FUNCTION public.delete_order_admin(p_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_permission('orders:cancel_delete') THEN
    RAISE EXCEPTION 'Sin permiso para eliminar pedidos.';
  END IF;

  DELETE FROM public.orders WHERE id = p_order_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_order_admin(UUID) TO authenticated, service_role;
