-- ============================================================================
-- La Sopota Eventos — Seed Inicial Completo (Idempotente)
-- 1. Roles y 22 Permisos RBAC
-- 2. Configuración Global (+504 9808-7101) y CMS Estilo Shopify Inicial
-- 3. Los 4 Catálogos Oficiales 100% Exactos + Reglas de Venta + Landings
-- ============================================================================

-- 1. ROLES Y PERMISOS GRANULARES
-- ============================================================================
INSERT INTO public.roles (code, name, description, is_system) VALUES
  ('superadmin', 'Administrador General', 'Control total de todos los módulos, finanzas, permisos y publicación web.', TRUE),
  ('vendedor', 'Vendedor / Atención Comercial', 'Gestiona pedidos, cotizaciones y atención a clientes sin acceso a reportes sensibles ni CMS.', TRUE),
  ('cocinero', 'Cocina / Operaciones KDS', 'Acceso exclusivo al KDS por bandejas, pedidos confirmados e impresión de comandas.', TRUE),
  ('finanzas', 'Finanzas y Contabilidad', 'Gestiona abonos, conciliación, cotizaciones y reportes financieros.', TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.permissions (code, module, name, sensitivity, description) VALUES
  ('orders:view', 'Pedidos', 'Ver pedidos y agenda', 'medium', 'Consultar bandeja de pedidos y calendario'),
  ('orders:create_manual', 'Pedidos', 'Crear pedidos manuales', 'medium', 'Registrar pedidos cerrados por WhatsApp'),
  ('orders:approve_deny', 'Pedidos', 'Aprobar o denegar pedidos', 'high', 'Aceptar o rechazar cupo en cocina'),
  ('orders:edit_items', 'Pedidos', 'Editar ítems de pedido', 'high', 'Modificar cantidades o selecciones de un pedido'),
  ('orders:cancel_delete', 'Pedidos', 'Cancelar pedidos', 'critical', 'Cancelar pedidos ya aprobados o confirmados'),
  ('kds:view_production', 'Cocina (KDS)', 'Ver tablero KDS por bandejas', 'medium', 'Consultar bandejas a preparar por fecha'),
  ('kds:update_status', 'Cocina (KDS)', 'Marcar bandejas listas/servidas', 'medium', 'Actualizar checkboxes del KDS en vivo'),
  ('kds:print_comanda', 'Cocina (KDS)', 'Imprimir comandas y hojas', 'low', 'Imprimir formato 80mm o Carta/A4'),
  ('quotes:view_create', 'Cotizaciones', 'Crear y ver cotizaciones', 'medium', 'Armar cotizaciones con ítems de catálogo o libres'),
  ('quotes:override_price', 'Cotizaciones', 'Editar precios en cotizaciones', 'high', 'Ajustar precios específicos por cliente sin alterar catálogo'),
  ('quotes:export_pdf', 'Cotizaciones', 'Exportar PDF Dual (Oscuro/Blanco)', 'low', 'Descargar propuestas formales en PDF'),
  ('quotes:convert_order', 'Cotizaciones', 'Convertir cotización a pedido (1 clic)', 'high', 'Transformar cotización aprobada en pedido oficial'),
  ('finance:view_payments', 'Finanzas', 'Ver historial de abonos', 'high', 'Consultar pagos y saldos pendientes'),
  ('finance:record_payment', 'Finanzas', 'Registrar abonos flexibles', 'critical', 'Registrar pagos parciales o totales con método'),
  ('finance:void_payment', 'Finanzas', 'Anular pagos con auditoría', 'critical', 'Anular pagos erróneos dejando rastro inmutable'),
  ('finance:view_reports', 'Finanzas', 'Ver y exportar reportes financieros', 'critical', 'Flujo de caja por rango de fechas y cartera'),
  ('catalog:edit_items', 'Catálogo y Landings', 'Editar menús, reglas y landings', 'high', 'Administrar productos, mínimos y campañas'),
  ('catalog:edit_prices', 'Catálogo y Landings', 'Cambiar precios del catálogo', 'critical', 'Modificar precios oficiales y recargos'),
  ('cms:edit_draft', 'Editor Web (CMS)', 'Editar borradores de página pública', 'medium', 'Subir fotos y editar bloques en borrador'),
  ('cms:publish', 'Editor Web (CMS)', 'Publicar cambios en vivo', 'high', 'Publicar configuración del CMS en la web pública'),
  ('users:manage_roles', 'Seguridad', 'Administrar usuarios y roles', 'critical', 'Crear cuentas futuras y asignar matriz de permisos'),
  ('audit:view_logs', 'Auditoría', 'Ver bitácora de auditoría', 'critical', 'Consultar historial inmutable de cambios sensibles')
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

-- 2. CONFIGURACIÓN GLOBAL (+504 9808-7101)
-- ============================================================================
INSERT INTO public.site_settings (
  id, brand_name, catering_brand_name, slogan, footer_slogan,
  whatsapp_number, whatsapp_display, city_location, accent_color, bg_color,
  whatsapp_templates
) VALUES (
  1,
  'La Sopota Eventos',
  'La Sopota Banquetes y Reuniones',
  'Esta Navidad, el único trabajo en tu cocina será servir la mesa. Del sazón se encarga La Sopota.',
  'LA MADRE DE TODAS LAS CENAS NAVIDEÑAS',
  '50498087101',
  '+504 9808-7101',
  'Comayagua, Honduras',
  '#D4AF37',
  '#141311',
  jsonb_build_object(
    'approved_reply', '¡Hola {nombre}! ✅ Confirmamos disponibilidad en La Sopota para tu pedido *{codigo}* del *{fecha}*. Para reservar formalmente tu cupo puedes realizar tu anticipo (sugerido 50%: L. {mitad}) a nuestras cuentas bancarias. ¡Envíanos tu comprobante por aquí!',
    'denied_reply', '¡Hola {nombre}! Gracias por escribir a La Sopota. Lamentablemente para el *{fecha}* ya alcanzamos nuestro cupo máximo en cocina ({motivo}). Con gusto podemos ofrecerte otra fecha u horario disponible.'
  )
) ON CONFLICT (id) DO UPDATE SET
  whatsapp_number = EXCLUDED.whatsapp_number,
  whatsapp_display = EXCLUDED.whatsapp_display;

-- 3. CMS ESTILO SHOPIFY INICIAL (PILAR 1 — 100% EDITABLE DESDE PILAR 3)
-- ============================================================================
INSERT INTO public.cms_sections (section_key, section_type, label, sort_order, is_visible, draft_config, published_config, published_at) VALUES
(
  'hero_main', 'hero', 'Portada Principal (Hero)', 1, TRUE,
  '{
    "badge": "La Sopota Eventos · Todo el Año",
    "headline": "Esta Navidad, tu único trabajo será",
    "highlightedText": "servir la mesa.",
    "subtitle": "Banquetes familiares, cenas navideñas, catering corporativo y celebraciones casuales con el sazón inconfundible de La Sopota.",
    "bgImageUrl": "/media/campana-navidad-2026.jpg",
    "overlayOpacity": 0.65,
    "heightMode": "full",
    "textSize": "xl",
    "primaryCta": { "label": "Armar Mi Pedido", "targetType": "landing", "targetValue": "/c/navidad-2026" },
    "secondaryCta": { "label": "Cotizar Evento por WhatsApp", "targetType": "whatsapp", "targetValue": "¡Hola La Sopota Eventos! Me gustaría cotizar un evento personalizado." }
  }'::jsonb,
  '{
    "badge": "La Sopota Eventos · Todo el Año",
    "headline": "Esta Navidad, tu único trabajo será",
    "highlightedText": "servir la mesa.",
    "subtitle": "Banquetes familiares, cenas navideñas, catering corporativo y celebraciones casuales con el sazón inconfundible de La Sopota.",
    "bgImageUrl": "/media/campana-navidad-2026.jpg",
    "overlayOpacity": 0.65,
    "heightMode": "full",
    "textSize": "xl",
    "primaryCta": { "label": "Armar Mi Pedido", "targetType": "landing", "targetValue": "/c/navidad-2026" },
    "secondaryCta": { "label": "Cotizar Evento por WhatsApp", "targetType": "whatsapp", "targetValue": "¡Hola La Sopota Eventos! Me gustaría cotizar un evento personalizado." }
  }'::jsonb,
  NOW()
),
(
  'services_year_round', 'services_grid', 'Servicios Todo el Año', 2, TRUE,
  '{
    "title": "Nuestros Servicios Todo el Año",
    "subtitle": "Elige la experiencia perfecta para tu celebración familiar, reunión empresarial o evento casual.",
    "columns": 3,
    "cards": [
      { "title": "Reuniones Navideñas", "description": "Cenas personales, combos familiares de 5 a 20 personas, Arma tu Cena y Boquitas.", "badgePrice": "Desde L. 220", "imageUrl": "/media/campana-navidad-2026.jpg", "actionType": "menu", "actionValue": "/menus?tab=navidad-2026" },
      { "title": "Eventos Corporativos y Catering", "description": "Propuesta gastronómica en loza blanca, montaje cero impacto, mesero ejecutivo y alquileres.", "badgePrice": "Desde L. 250 / p.p.", "imageUrl": "/media/campana-navidad-2026.jpg", "actionType": "menu", "actionValue": "/menus?tab=corporativos" },
      { "title": "Eventos Casuales: Taqueadas y Pupusas", "description": "Tacos con doble tortilla, gringas, barra completa de salsas y pupusas mixtas recién hechas.", "badgePrice": "Desde L. 75", "imageUrl": "/media/boquitas-navidenas.jpg", "actionType": "menu", "actionValue": "/menus?tab=eventos-casuales" }
    ]
  }'::jsonb,
  '{
    "title": "Nuestros Servicios Todo el Año",
    "subtitle": "Elige la experiencia perfecta para tu celebración familiar, reunión empresarial o evento casual.",
    "columns": 3,
    "cards": [
      { "title": "Reuniones Navideñas", "description": "Cenas personales, combos familiares de 5 a 20 personas, Arma tu Cena y Boquitas.", "badgePrice": "Desde L. 220", "imageUrl": "/media/campana-navidad-2026.jpg", "actionType": "menu", "actionValue": "/menus?tab=navidad-2026" },
      { "title": "Eventos Corporativos y Catering", "description": "Propuesta gastronómica en loza blanca, montaje cero impacto, mesero ejecutivo y alquileres.", "badgePrice": "Desde L. 250 / p.p.", "imageUrl": "/media/campana-navidad-2026.jpg", "actionType": "menu", "actionValue": "/menus?tab=corporativos" },
      { "title": "Eventos Casuales: Taqueadas y Pupusas", "description": "Tacos con doble tortilla, gringas, barra completa de salsas y pupusas mixtas recién hechas.", "badgePrice": "Desde L. 75", "imageUrl": "/media/boquitas-navidenas.jpg", "actionType": "menu", "actionValue": "/menus?tab=eventos-casuales" }
    ]
  }'::jsonb,
  NOW()
),
(
  'campaign_boquitas', 'campaign_banner', 'Campaña Boquitas Navideñas', 3, TRUE,
  '{
    "badge": "Complemento Estrella · L. 20 c/u",
    "title": "Boquitas Navideñas para tus Celebraciones",
    "description": "Deditos de queso, mini pizzas, catrachitas, rollitos, shots de flan y más. Ideales para abrir tus cenas navideñas o eventos corporativos (mínimo 25 unidades).",
    "imageUrl": "/media/boquitas-navidenas.jpg",
    "layout": "image-right",
    "ctaLabel": "Armar Bandeja de Boquitas",
    "targetSlug": "/menus?tab=boquitas-navidenas"
  }'::jsonb,
  '{
    "badge": "Complemento Estrella · L. 20 c/u",
    "title": "Boquitas Navideñas para tus Celebraciones",
    "description": "Deditos de queso, mini pizzas, catrachitas, rollitos, shots de flan y más. Ideales para abrir tus cenas navideñas o eventos corporativos (mínimo 25 unidades).",
    "imageUrl": "/media/boquitas-navidenas.jpg",
    "layout": "image-right",
    "ctaLabel": "Armar Bandeja de Boquitas",
    "targetSlug": "/menus?tab=boquitas-navidenas"
  }'::jsonb,
  NOW()
),
(
  'success_cases_gallery', 'success_cases', 'Casos de Éxito y Eventos', 4, TRUE,
  '{
    "title": "Casos de Éxito",
    "subtitle": "Sube aquí las fotografías de tus eventos reales desde el Editor Web para mostrar tu trabajo a nuevos clientes.",
    "columns": 3,
    "imageAspect": "4:3",
    "items": [
      { "id": "case-1", "title": "Banquete Navideño Familiar", "eventType": "Reunión Navideña", "guestCount": 20, "imageUrl": "/media/campana-navidad-2026.jpg", "quoteText": "Todo llegó caliente, abundante y sin pasar horas en la cocina." },
      { "id": "case-2", "title": "Mesa de Boquitas de Fin de Año", "eventType": "Evento Corporativo", "guestCount": 45, "imageUrl": "/media/boquitas-navidenas.jpg", "quoteText": "Presentación impecable para nuestra celebración de oficina." }
    ]
  }'::jsonb,
  '{
    "title": "Casos de Éxito",
    "subtitle": "Sube aquí las fotografías de tus eventos reales desde el Editor Web para mostrar tu trabajo a nuevos clientes.",
    "columns": 3,
    "imageAspect": "4:3",
    "items": [
      { "id": "case-1", "title": "Banquete Navideño Familiar", "eventType": "Reunión Navideña", "guestCount": 20, "imageUrl": "/media/campana-navidad-2026.jpg", "quoteText": "Todo llegó caliente, abundante y sin pasar horas en la cocina." },
      { "id": "case-2", "title": "Mesa de Boquitas de Fin de Año", "eventType": "Evento Corporativo", "guestCount": 45, "imageUrl": "/media/boquitas-navidenas.jpg", "quoteText": "Presentación impecable para nuestra celebración de oficina." }
    ]
  }'::jsonb,
  NOW()
) ON CONFLICT (section_key) DO NOTHING;

-- 4. LOS 4 MENÚS Y SUS REGLAS DE VENTA DINÁMICAS
-- ============================================================================
INSERT INTO public.menus (slug, name, subtitle, menu_kind, hero_image_url, badge_text, sort_order) VALUES
  ('navidad-2026', 'Reuniones Navideñas 2026', 'Cenas Personales, Combos Familiares (5 a 20 personas) y Arma Tu Cena.', 'seasonal', '/media/campana-navidad-2026.jpg', 'Desde L. 220', 1),
  ('corporativos', 'Reuniones Corporativas y Catering', 'Arma tu evento corporativo con proteína, 2 guarniciones de alta gama, montaje en loza blanca y logística.', 'corporate', '/media/campana-navidad-2026.jpg', 'Mín. 15 invitados', 2),
  ('eventos-casuales', 'Eventos Casuales: Taqueadas y Pupusas', 'Tacos con doble tortilla, gringas, barra completa de salsas y pupusas mixtas.', 'casual', '/media/boquitas-navidenas.jpg', 'Desde L. 75', 3),
  ('boquitas-navidenas', 'Boquitas Navideñas', 'Saladas y dulces a L. 20 c/u para complementar tus celebraciones.', 'boquitas', '/media/boquitas-navidenas.jpg', 'L. 20 c/u · Mín. 25', 4)
ON CONFLICT (slug) DO NOTHING;

-- Reglas de venta 100% editables desde Pilar 3
INSERT INTO public.menu_sales_rules (
  menu_id, min_quantity, min_quantity_unit, allow_onsite_service, onsite_threshold_qty,
  onsite_below_threshold_message, onsite_mobilization_notice, short_notice_days, enable_boquitas_upsell, combo_20_tray_label
)
SELECT id, 1, 'unidades', FALSE, NULL,
  'Todos los pedidos navideños se entregan empacados en bandejas para recoger en local.',
  NULL, 3, TRUE, '1 bandeja de 20 personas / 2 bandejas de 10 personas'
FROM public.menus WHERE slug = 'navidad-2026'
ON CONFLICT (menu_id) DO NOTHING;

INSERT INTO public.menu_sales_rules (
  menu_id, min_quantity, min_quantity_unit, allow_onsite_service, onsite_threshold_qty,
  onsite_below_threshold_message, onsite_mobilization_notice, short_notice_days, enable_boquitas_upsell
)
SELECT id, 15, 'invitados', TRUE, 15,
  'Los menús corporativos con montaje en loza blanca requieren un mínimo de 15 invitados.',
  'La movilización hacia el lugar del evento conlleva un costo adicional según la ubicación (confirmado en tu cotización formal).',
  3, TRUE
FROM public.menus WHERE slug = 'corporativos'
ON CONFLICT (menu_id) DO NOTHING;

INSERT INTO public.menu_sales_rules (
  menu_id, min_quantity, min_quantity_unit, allow_onsite_service, onsite_threshold_qty,
  onsite_below_threshold_message, onsite_mobilization_notice, short_notice_days, enable_boquitas_upsell
)
SELECT id, 1, 'platos', TRUE, 25,
  'Con menos de 25 platos tu pedido se empaca en bandejas para recoger en casa. Al llegar a 25 platos o más puedes solicitar preparación en el lugar de tu evento.',
  'La preparación en el lugar del evento (25+ platos) incluye un costo adicional por movilización según la zona.',
  3, TRUE
FROM public.menus WHERE slug = 'eventos-casuales'
ON CONFLICT (menu_id) DO NOTHING;

INSERT INTO public.menu_sales_rules (
  menu_id, min_quantity, min_quantity_unit, allow_onsite_service, onsite_threshold_qty,
  onsite_below_threshold_message, onsite_mobilization_notice, short_notice_days, enable_boquitas_upsell
)
SELECT id, 25, 'unidades', FALSE, NULL,
  'El pedido mínimo de Boquitas Navideñas es de 25 unidades (puedes combinar sabores salados y dulces).',
  NULL, 3, FALSE
FROM public.menus WHERE slug = 'boquitas-navidenas'
ON CONFLICT (menu_id) DO NOTHING;

-- 5. CATEGORÍAS Y PRODUCTOS OFICIALES (SEED COMPLETO EN BLOQUE DO)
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

  -- Categorías Navideñas
  INSERT INTO public.menu_categories (menu_id, slug, name, category_kind, sort_order) VALUES
    (m_nav, 'cenas-personales', 'Cenas Personales (Bandeja Individual)', 'personal', 1),
    (m_nav, 'combos-5-personas', 'Combos Familiares — Para 5 Personas', 'combo', 2),
    (m_nav, 'combos-grupos-grandes', 'Combos Familiares — Grupos Grandes (10, 15 y 20 personas)', 'combo', 3),
    (m_nav, 'arma-tu-cena-carnes', 'Arma Tu Cena — Platos Fuertes Individuales', 'a_la_carte', 4),
    (m_nav, 'arma-tu-cena-guarniciones', 'Arma Tu Cena — Guarniciones por Tamaño', 'a_la_carte', 5),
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
    (m_nav, c_pers, 'NAV-PERS-CLASICA', 'Bandeja Personal "La Clásica" (Ave)', 'Porción abundante en bandeja individual.', 'bandeja', 1, 220.00, '["Cuarto de Pollo horneado tradicional","Arroz con vegetales","Ensalada de papas tradicional","Ensalada de lechuga","1 Panecillo"]'::jsonb, 1),
    (m_nav, c_pers, 'NAV-PERS-TRADICIONAL', 'Bandeja Personal "La Tradicional" (Cerdo)', 'Medallones jugosos de pierna horneada en bandeja individual.', 'bandeja', 1, 300.00, '["Medallones de Pierna horneada (8 a 10 onzas)","Arroz amarillo","Ensalada de papas tradicional","Ensalada de lechuga","1 Panecillo"]'::jsonb, 2),
    (m_nav, c_pers, 'NAV-PERS-MIXTA', 'Bandeja Personal "La Sopota Mixta"', 'Para los que comen fuerte: pierna + pollo y guarniciones navideñas.', 'bandeja', 1, 400.00, '["Porción de Pierna horneada y Porción de Pollo horneado","Arroz navideño (con almendra y tocino)","Ensalada de papa navideña","Ensalada de lechuga","1 Panecillo"]'::jsonb, 3)
  ON CONFLICT (sku) DO NOTHING;

  -- Combos Familiares (5, 10, 15, 20 personas)
  INSERT INTO public.products (menu_id, category_id, sku, name, description, pricing_unit, servings_pax, compare_at_price, price, includes_summary, sort_order) VALUES
    (m_nav, c_comb5, 'NAV-CMB5-NOCHEBUENA', 'Nochebuena Clásica (Ave)', 'Ideal para 5 personas. Elige 3 guarniciones a tu gusto.', 'combo', 5, 900.00, 840.00, '["1 Pollo horneado tradicional (4 a 6 libras)","3 Guarniciones a elegir (para 5 personas)","5 Panecillos"]'::jsonb, 1),
    (m_nav, c_comb5, 'NAV-CMB5-TRADICION', 'Tradición Hondureña (Cerdo)', 'El clásico de clásicos con pierna horneada para 5 personas.', 'combo', 5, 1755.00, 1590.00, '["1 Bandeja de Pierna horneada (5 libras)","3 Guarniciones a elegir (para 5 personas)","5 Panecillos"]'::jsonb, 2),
    (m_nav, c_comb5, 'NAV-CMB5-BUENGUSTO', 'El Buen Gusto (Cerdo Especial)', 'Elige Lomo relleno o Costilla BBQ (5 libras) para 5 personas.', 'combo', 5, 1900.00, 1750.00, '["1 Bandeja a elegir: Lomo relleno o Costilla BBQ (5 libras)","3 Guarniciones a elegir (para 5 personas)","5 Panecillos"]'::jsonb, 3),
    (m_nav, c_comb5, 'NAV-CMB5-DUOFESTIVO', 'Dúo Festivo (Mixto Abundante)', 'Pierna horneada + Pollo horneado para 5 personas.', 'combo', 5, 2100.00, 1950.00, '["1 Bandeja de Pierna horneada (5 libras)","1 Pollo horneado tradicional (4 a 6 libras)","3 Guarniciones a elegir (para 5 personas)","5 Panecillos"]'::jsonb, 4),
    (m_nav, c_combG, 'NAV-CMB10-GRANMESA', 'La Gran Mesa (Para 10 personas - Mixto)', 'Banquete mixto abundante para 10 personas.', 'combo', 10, 2630.00, 2390.00, '["1 Bandeja de Pierna horneada (5 libras)","1 Pollo horneado Grande (6 a 8 libras)","3 Guarniciones a elegir (para 10 personas)","10 Panecillos"]'::jsonb, 1),
    (m_nav, c_combG, 'NAV-CMB15-BANQUETE', 'Banquete Familiar (Para 15 personas - Mixto)', '2 bandejas de cerdo combinables + Pollo grande para 15 personas.', 'combo', 15, 3935.00, 3750.00, '["2 Bandejas a elegir (mezcla permitida): Pierna horneada o Costilla tradicional (10 libras total)","1 Pollo horneado Grande (6 a 8 libras)","3 Guarniciones a elegir (para 15 personas)","15 Panecillos"]'::jsonb, 2),
    (m_nav, c_combG, 'NAV-CMB20-FINANIO', 'Fiesta de Fin de Año (Para 20 personas - Mixto)', 'Nuestro gran banquete para 20 personas con 2 bandejas combinables y 2 pollos grandes.', 'combo', 20, 4920.00, 4700.00, '["2 Bandejas a elegir (mezcla permitida): Pierna horneada o Costilla tradicional (10 libras total)","2 Pollos horneados Grandes (6 a 8 libras cada uno)","3 Guarniciones a elegir (para 20 personas)","20 Panecillos"]'::jsonb, 3)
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

  -- Guarniciones Individuales (Arma Tu Cena — 5, 10 y 15 personas)
  INSERT INTO public.products (menu_id, category_id, sku, name, description, pricing_unit, servings_pax, price, sort_order) VALUES
    -- Arroces
    (m_nav, c_guarn, 'NAV-G-ARROZ-AMA-5', 'Arroz amarillo (5 personas)', 'Arroces', 'bandeja', 5, 210.00, 1),
    (m_nav, c_guarn, 'NAV-G-ARROZ-AMA-10', 'Arroz amarillo (10 personas)', 'Arroces', 'bandeja', 10, 315.00, 2),
    (m_nav, c_guarn, 'NAV-G-ARROZ-AMA-15', 'Arroz amarillo (15 personas)', 'Arroces', 'bandeja', 15, 420.00, 3),
    (m_nav, c_guarn, 'NAV-G-ARROZ-VEG-5', 'Arroz con vegetales (5 personas)', 'Arroces', 'bandeja', 5, 265.00, 4),
    (m_nav, c_guarn, 'NAV-G-ARROZ-VEG-10', 'Arroz con vegetales (10 personas)', 'Arroces', 'bandeja', 10, 370.00, 5),
    (m_nav, c_guarn, 'NAV-G-ARROZ-VEG-15', 'Arroz con vegetales (15 personas)', 'Arroces', 'bandeja', 15, 475.00, 6),
    (m_nav, c_guarn, 'NAV-G-ARROZ-NAV-5', 'Arroz navideño — almendra y tocino (5 personas)', 'Arroces', 'bandeja', 5, 330.00, 7),
    (m_nav, c_guarn, 'NAV-G-ARROZ-NAV-10', 'Arroz navideño — almendra y tocino (10 personas)', 'Arroces', 'bandeja', 10, 440.00, 8),
    (m_nav, c_guarn, 'NAV-G-ARROZ-NAV-15', 'Arroz navideño — almendra y tocino (15 personas)', 'Arroces', 'bandeja', 15, 550.00, 9),
    -- Ensaladas Frescas
    (m_nav, c_guarn, 'NAV-G-ENS-LECH-5', 'Ensalada de lechuga tradicional (5 personas)', 'Ensaladas Frescas', 'bandeja', 5, 210.00, 10),
    (m_nav, c_guarn, 'NAV-G-ENS-LECH-10', 'Ensalada de lechuga tradicional (10 personas)', 'Ensaladas Frescas', 'bandeja', 10, 315.00, 11),
    (m_nav, c_guarn, 'NAV-G-ENS-LECH-15', 'Ensalada de lechuga tradicional (15 personas)', 'Ensaladas Frescas', 'bandeja', 15, 420.00, 12),
    (m_nav, c_guarn, 'NAV-G-ENS-COD-5', 'Ensalada de coditos con jamón y queso (5 personas)', 'Ensaladas Frescas', 'bandeja', 5, 330.00, 13),
    (m_nav, c_guarn, 'NAV-G-ENS-COD-10', 'Ensalada de coditos con jamón y queso (10 personas)', 'Ensaladas Frescas', 'bandeja', 10, 440.00, 14),
    (m_nav, c_guarn, 'NAV-G-ENS-COD-15', 'Ensalada de coditos con jamón y queso (15 personas)', 'Ensaladas Frescas', 'bandeja', 15, 550.00, 15),
    (m_nav, c_guarn, 'NAV-G-ENS-TORN-5', 'Ensalada de tornillos con brócoli y tocino (5 personas)', 'Ensaladas Frescas', 'bandeja', 5, 330.00, 16),
    (m_nav, c_guarn, 'NAV-G-ENS-TORN-10', 'Ensalada de tornillos con brócoli y tocino (10 personas)', 'Ensaladas Frescas', 'bandeja', 10, 440.00, 17),
    (m_nav, c_guarn, 'NAV-G-ENS-TORN-15', 'Ensalada de tornillos con brócoli y tocino (15 personas)', 'Ensaladas Frescas', 'bandeja', 15, 550.00, 18),
    (m_nav, c_guarn, 'NAV-G-ENS-WALD-5', 'Ensalada Waldorf — manzana, uva, frutos secos (5 personas)', 'Ensaladas Frescas', 'bandeja', 5, 385.00, 19),
    (m_nav, c_guarn, 'NAV-G-ENS-WALD-10', 'Ensalada Waldorf — manzana, uva, frutos secos (10 personas)', 'Ensaladas Frescas', 'bandeja', 10, 495.00, 20),
    (m_nav, c_guarn, 'NAV-G-ENS-WALD-15', 'Ensalada Waldorf — manzana, uva, frutos secos (15 personas)', 'Ensaladas Frescas', 'bandeja', 15, 605.00, 21),
    -- Papas y Vegetales
    (m_nav, c_guarn, 'NAV-G-PAPA-TRAD-5', 'Ensalada de papas tradicional (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 210.00, 22),
    (m_nav, c_guarn, 'NAV-G-PAPA-TRAD-10', 'Ensalada de papas tradicional (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 315.00, 23),
    (m_nav, c_guarn, 'NAV-G-PAPA-TRAD-15', 'Ensalada de papas tradicional (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 420.00, 24),
    (m_nav, c_guarn, 'NAV-G-PURE-5', 'Puré de papas cremoso con gravy (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 265.00, 25),
    (m_nav, c_guarn, 'NAV-G-PURE-10', 'Puré de papas cremoso con gravy (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 370.00, 26),
    (m_nav, c_guarn, 'NAV-G-PURE-15', 'Puré de papas cremoso con gravy (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 475.00, 27),
    (m_nav, c_guarn, 'NAV-G-PAPA-NAV-5', 'Ensalada de papa navideña con manzana (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 275.00, 28),
    (m_nav, c_guarn, 'NAV-G-PAPA-NAV-10', 'Ensalada de papa navideña con manzana (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 385.00, 29),
    (m_nav, c_guarn, 'NAV-G-PAPA-NAV-15', 'Ensalada de papa navideña con manzana (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 495.00, 30),
    (m_nav, c_guarn, 'NAV-G-PAPA-GRAT-5', 'Papas gratinadas 3 quesos (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 330.00, 31),
    (m_nav, c_guarn, 'NAV-G-PAPA-GRAT-10', 'Papas gratinadas 3 quesos (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 440.00, 32),
    (m_nav, c_guarn, 'NAV-G-PAPA-GRAT-15', 'Papas gratinadas 3 quesos (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 550.00, 33),
    (m_nav, c_guarn, 'NAV-G-VEG-VAP-5', 'Vegetales mixtos al vapor (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 265.00, 34),
    (m_nav, c_guarn, 'NAV-G-VEG-VAP-10', 'Vegetales mixtos al vapor (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 370.00, 35),
    (m_nav, c_guarn, 'NAV-G-VEG-VAP-15', 'Vegetales mixtos al vapor (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 475.00, 36),
    (m_nav, c_guarn, 'NAV-G-VEG-BROC-5', 'Vegetales en crema de brócoli (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 330.00, 37),
    (m_nav, c_guarn, 'NAV-G-VEG-BROC-10', 'Vegetales en crema de brócoli (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 440.00, 38),
    (m_nav, c_guarn, 'NAV-G-VEG-BROC-15', 'Vegetales en crema de brócoli (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 550.00, 39),
    (m_nav, c_guarn, 'NAV-G-VEG-HONG-5', 'Vegetales en crema de hongos (5 personas)', 'Papas y Vegetales', 'bandeja', 5, 330.00, 40),
    (m_nav, c_guarn, 'NAV-G-VEG-HONG-10', 'Vegetales en crema de hongos (10 personas)', 'Papas y Vegetales', 'bandeja', 10, 440.00, 41),
    (m_nav, c_guarn, 'NAV-G-VEG-HONG-15', 'Vegetales en crema de hongos (15 personas)', 'Papas y Vegetales', 'bandeja', 15, 550.00, 42)
  ON CONFLICT (sku) DO NOTHING;

  -- Extras Navideños
  INSERT INTO public.products (menu_id, category_id, sku, name, pricing_unit, price, sort_order) VALUES
    (m_nav, c_extras, 'NAV-EXT-PANECILLO', 'Panecillo', 'unidad', 5.00, 1),
    (m_nav, c_extras, 'NAV-EXT-TORTILLA', 'Tortillas', 'unidad', 2.00, 2),
    (m_nav, c_extras, 'NAV-EXT-GRAVY', 'Gravy', 'unidad', 40.00, 3),
    (m_nav, c_extras, 'NAV-EXT-ADEREZO', 'Aderezo de la casa', 'unidad', 40.00, 4)
  ON CONFLICT (sku) DO NOTHING;

  -- Categorías y Productos Corporativos ("Arma Tu Evento Corporativo")
  INSERT INTO public.menu_categories (menu_id, slug, name, category_kind, sort_order) VALUES
    (m_corp, 'proteinas-corporativas', 'I. Menú Principal — Proteína por Invitado (Incluye 2 Guarniciones y Loza Blanca)', 'protein_pp', 1),
    (m_corp, 'guarniciones-corporativas', 'Guarniciones de Alta Gama (Elegir 2 Incluidas)', 'side_included', 2),
    (m_corp, 'complementos-corporativos', 'II. Complementos Opcionales (Por Persona)', 'complement_pp', 3),
    (m_corp, 'logistica-corporativa', 'III. Logística, Montaje y Alquileres', 'logistics', 4)
  ON CONFLICT (menu_id, slug) DO NOTHING;

  SELECT id INTO c_cp_prot FROM public.menu_categories WHERE menu_id = m_corp AND slug = 'proteinas-corporativas';
  SELECT id INTO c_cp_guarn FROM public.menu_categories WHERE menu_id = m_corp AND slug = 'guarniciones-corporativas';
  SELECT id INTO c_cp_comp FROM public.menu_categories WHERE menu_id = m_corp AND slug = 'complementos-corporativos';
  SELECT id INTO c_cp_log FROM public.menu_categories WHERE menu_id = m_corp AND slug = 'logistica-corporativa';

  INSERT INTO public.products (menu_id, category_id, sku, name, description, pricing_unit, price, sort_order) VALUES
    (m_corp, c_cp_prot, 'CORP-PROT-POLLO', 'Suprema de Pollo (Crema de Quesos con Espinaca o Crema de Champiñones)', 'Pechuga tierna bañada en la salsa caliente de su preferencia + 2 guarniciones + vajilla de loza blanca.', 'persona', 250.00, 1),
    (m_corp, c_cp_prot, 'CORP-PROT-CERDO', 'Medallones de Cerdo con Glaseado de Durazno y Romero', 'Corte magro bañado en reducción brillante y agridulce + 2 guarniciones + vajilla de loza blanca.', 'persona', 280.00, 2),
    (m_corp, c_cp_prot, 'CORP-PROT-RES', 'Lomo de Res en Salsa de Vino Tinto y Champiñones', 'Medallón de res premium sellado y bañado en reducción de vino tinto + 2 guarniciones + vajilla de loza blanca.', 'persona', 350.00, 3),
    (m_corp, c_cp_guarn, 'CORP-GUARN-PURE', 'Puré de Papa Sedoso con crujiente de tocino premium y cebollín', 'Incluida en el menú principal.', 'persona', 0.00, 1),
    (m_corp, c_cp_guarn, 'CORP-GUARN-WALDORF', 'Ensalada Waldorf Ejecutiva (manzanas verdes, uvas, apio y nueces)', 'Incluida en el menú principal.', 'persona', 0.00, 2),
    (m_corp, c_cp_guarn, 'CORP-GUARN-VERDOR', 'Ensalada de Verdor Fresco (tomates cherry, almendras y vinagreta miel-mostaza)', 'Incluida en el menú principal.', 'persona', 0.00, 3),
    (m_corp, c_cp_guarn, 'CORP-GUARN-PILAF', 'Arroz Pilaf a las Finas Hierbas con almendras fileteadas tostadas', 'Incluida en el menú principal.', 'persona', 0.00, 4),
    (m_corp, c_cp_guarn, 'CORP-GUARN-MILHOJAS', 'Milhojas de Papa (Gratin Dauphinois) con crema y queso gruyer', 'Incluida en el menú principal.', 'persona', 0.00, 5),
    (m_corp, c_cp_comp, 'CORP-COMP-QUESOS', 'Mini Tabla de Quesos Individual (Bienvenida)', 'Quesos madurados, jamón curado, nueces y jalea artesanal.', 'persona', 200.00, 1),
    (m_corp, c_cp_comp, 'CORP-COMP-CHEESECAKE', 'Shots de Cheesecake de Maracuyá', 'Postre sedoso con coulis vibrante servido en vaso cristalino.', 'persona', 90.00, 2),
    (m_corp, c_cp_comp, 'CORP-COMP-TORREJA', 'Torreja Tradicional Ejecutiva', 'Presentación estructurada bañada en crema de leche y especias cálidas.', 'persona', 60.00, 3),
    (m_corp, c_cp_comp, 'CORP-COMP-ARROZLECHE', 'Copa Sedosa de Arroz con Leche', 'Textura ultra cremosa con canela fina y almendra tostada.', 'persona', 60.00, 4),
    (m_corp, c_cp_log, 'CORP-LOG-MESERO', 'Atención de Sala (Mesero Ejecutivo)', 'Montaje previo, servicio sincronizado y desmontaje total bajo protocolo cero impacto.', 'evento', 1000.00, 1),
    (m_corp, c_cp_log, 'CORP-LOG-CRISTALERIA', 'Alquiler de Cristalería y Mobiliario (A cotizar según invitados)', 'Copas, vajilla adicional, chafing dishes o mantelería.', 'evento', 0.00, 2),
    (m_corp, c_cp_log, 'CORP-LOG-BEBIDAS', 'Refrescos / Estación de Bebidas (A cotizar)', 'Incluir refrescos, agua o bebidas para los invitados.', 'evento', 0.00, 3)
  ON CONFLICT (sku) DO NOTHING;

  -- Categorías y Productos Eventos Casuales (Taqueadas Platos #1, #2, #3 y Pupusas #4)
  INSERT INTO public.menu_categories (menu_id, slug, name, category_kind, sort_order) VALUES
    (m_cas, 'taqueadas', 'Taqueadas (Doble Tortilla + Barra Completa)', 'taqueada', 1),
    (m_cas, 'pupusas', 'Pupusas Mixtas (Chicharrón y Quesillo)', 'pupusas', 2)
  ON CONFLICT (menu_id, slug) DO NOTHING;

  SELECT id INTO c_taq FROM public.menu_categories WHERE menu_id = m_cas AND slug = 'taqueadas';
  SELECT id INTO c_pup FROM public.menu_categories WHERE menu_id = m_cas AND slug = 'pupusas';

  INSERT INTO public.products (menu_id, category_id, sku, name, description, pricing_unit, servings_pax, price, includes_summary, sort_order) VALUES
    (m_cas, c_taq, 'CAS-PLATO-1', 'Plato #1 — 3 Tacos y 1 Gringa', '1 taco res asado, 1 taco al pastor de cerdo, 1 taco de pollo (doble tortilla) + 1 gringa de carne mixta y quesillo.', 'plato', 1, 170.00, '["1 taco res asado, 1 al pastor cerdo, 1 pollo (doble tortilla)","1 gringa carne mixta y quesillo","Tomate, chile dulce, cebolla, culantrillo, salsas blanca/roja/guacamole, encurtido, jalapeño toreado, limón y rábanos","Incluye platos, servilletas y bolsas para basura"]'::jsonb, 1),
    (m_cas, c_taq, 'CAS-PLATO-2', 'Plato #2 — 2 Tacos y 1 Gringa', '2 tacos carne a su elección (doble tortilla) + 1 gringa de carne mixta y quesillo.', 'plato', 1, 140.00, '["2 tacos carne a elección (doble tortilla)","1 gringa carne mixta y quesillo","Barra completa de salsas, guacamole, encurtido, jalapeño toreado, limón y rábanos","Incluye platos, servilletas y bolsas para basura"]'::jsonb, 2),
    (m_cas, c_taq, 'CAS-PLATO-3', 'Plato #3 — 3 Tacos', '3 tacos carne a su elección con doble tortilla y barra completa.', 'plato', 1, 130.00, '["3 tacos carne a elección (doble tortilla)","Barra completa de salsas, guacamole, encurtido, jalapeño toreado, limón y rábanos","Incluye platos, servilletas y bolsas para basura"]'::jsonb, 3),
    (m_cas, c_pup, 'CAS-PLATO-4A', 'Plato #4 — 2 Pupusas Mixtas', '2 pupusas mixtas de chicharrón y quesillo recién hechas.', 'plato', 1, 75.00, '["2 pupusas mixtas (chicharrón y quesillo)","Ensalada de repollo, encurtido de la casa, salsa roja y salsa picante","Incluye platos, servilletas y bolsas para basura"]'::jsonb, 1),
    (m_cas, c_pup, 'CAS-PLATO-4B', 'Plato #4 — 3 Pupusas Mixtas', '3 pupusas mixtas de chicharrón y quesillo recién hechas.', 'plato', 1, 100.00, '["3 pupusas mixtas (chicharrón y quesillo)","Ensalada de repollo, encurtido de la casa, salsa roja y salsa picante","Incluye platos, servilletas y bolsas para basura"]'::jsonb, 2)
  ON CONFLICT (sku) DO NOTHING;

  -- Categorías y Productos Boquitas Navideñas (L. 20 c/u · Mín. 25)
  INSERT INTO public.menu_categories (menu_id, slug, name, category_kind, sort_order) VALUES
    (m_boq, 'boquitas-saladas', 'Boquitas Saladas (L. 20 c/u)', 'boquita_salada', 1),
    (m_boq, 'boquitas-dulces', 'Boquitas Dulces (L. 20 c/u)', 'boquita_dulce', 2)
  ON CONFLICT (menu_id, slug) DO NOTHING;

  SELECT id INTO c_boq_sal FROM public.menu_categories WHERE menu_id = m_boq AND slug = 'boquitas-saladas';
  SELECT id INTO c_boq_dul FROM public.menu_categories WHERE menu_id = m_boq AND slug = 'boquitas-dulces';

  INSERT INTO public.products (menu_id, category_id, sku, name, pricing_unit, price, sort_order) VALUES
    (m_boq, c_boq_sal, 'BOQ-DEDITOS', 'Deditos de queso', 'unidad', 20.00, 1),
    (m_boq, c_boq_sal, 'BOQ-ROLL-JAMON', 'Rollito de jamón y queso', 'unidad', 20.00, 2),
    (m_boq, c_boq_sal, 'BOQ-ROLL-POLLO', 'Rollito de pollo', 'unidad', 20.00, 3),
    (m_boq, c_boq_sal, 'BOQ-EMPANADITA', 'Empanadita de carne', 'unidad', 20.00, 4),
    (m_boq, c_boq_sal, 'BOQ-TAQUITO', 'Taquito', 'unidad', 20.00, 5),
    (m_boq, c_boq_sal, 'BOQ-MINIPIZZA', 'Mini Pizza', 'unidad', 20.00, 6),
    (m_boq, c_boq_sal, 'BOQ-CATRACHITAS', 'Catrachitas', 'unidad', 20.00, 7),
    (m_boq, c_boq_dul, 'BOQ-FLAN', 'Shot de flan', 'unidad', 20.00, 1),
    (m_boq, c_boq_dul, 'BOQ-MOSAICO', 'Gelatina Mosaico', 'unidad', 20.00, 2),
    (m_boq, c_boq_dul, 'BOQ-ARROZLECHE', 'Vasito de Arroz con leche', 'unidad', 20.00, 3)
  ON CONFLICT (sku) DO NOTHING;

  -- Landings de Campaña iniciales
  INSERT INTO public.campaign_landings (slug, title, headline, subtitle, hero_image_url, cta_label, menu_id) VALUES
    ('navidad-2026', 'Menú Navideño 2026', 'Esta Navidad, tu único trabajo será servir la mesa.', 'Cenas personales desde L. 220 y Combos Familiares para 5, 10, 15 y 20 personas.', '/media/campana-navidad-2026.jpg', 'Armar Mi Cena Navideña', m_nav),
    ('corporativos', 'Eventos Corporativos y Catering', 'Eleva tu reunión empresarial con La Sopota Banquetes.', 'Menús desde L. 250 por invitado en vajilla de loza blanca con montaje cero impacto.', '/media/campana-navidad-2026.jpg', 'Armar Mi Evento Corporativo', m_corp),
    ('taqueadas-pupusas', 'Taqueadas y Pupusas para Eventos', 'El sabor favorito de tus celebraciones casuales.', 'Tacos con doble tortilla, gringas y pupusas mixtas recién hechas (desde 25 platos en tu evento).', '/media/boquitas-navidenas.jpg', 'Pedir Taqueada o Pupusas', m_cas),
    ('boquitas', 'Boquitas Navideñas', 'Boquitas Saladas y Dulces a solo L. 20 c/u.', 'Arma tu bandeja personalizada a partir de 25 unidades.', '/media/boquitas-navidenas.jpg', 'Elegir Mis Boquitas', m_boq)
  ON CONFLICT (slug) DO NOTHING;
END $$;
