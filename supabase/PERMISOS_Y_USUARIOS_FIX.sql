-- ============================================================================
-- La Sopota Eventos — Permisos de Tablas PostgREST y Cuentas de Acceso
-- Ejecutar este script en Supabase SQL Editor para autorizar a authenticated y anon
-- ============================================================================

-- 1. Otorgar uso del esquema público a los roles de Supabase
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- 2. Otorgar permisos en todas las tablas, vistas y secuencias existentes
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

-- 3. Asegurar permisos por defecto para cualquier tabla futura
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;

-- 4. Vincular o actualizar los 2 usuarios administradores
INSERT INTO public.user_profiles (id, email, full_name, role_id, is_sandbox_account, is_active)
SELECT 
  u.id,
  u.email,
  CASE 
    WHEN u.email LIKE '%dev%' THEN 'Desarrollador (Pruebas)'
    ELSE 'Administrador La Sopota'
  END AS full_name,
  (SELECT id FROM public.roles WHERE code = 'superadmin' LIMIT 1) AS role_id,
  (u.email LIKE '%dev%') AS is_sandbox_account,
  TRUE AS is_active
FROM auth.users u
WHERE u.email IN ('dev@lasopotaeventos.com', 'admin@lasopotaeventos.com')
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  role_id = EXCLUDED.role_id,
  full_name = EXCLUDED.full_name,
  is_sandbox_account = EXCLUDED.is_sandbox_account,
  is_active = TRUE;

-- 5. Tutorial de Onboarding:
-- - dev: tutorial saltado
-- - admin: tutorial activo para el cliente en su primera entrada
INSERT INTO public.user_onboarding_progress (user_id, onboarding_completed)
SELECT 
  u.id, 
  (u.email LIKE '%dev%') AS onboarding_completed
FROM auth.users u
WHERE u.email IN ('dev@lasopotaeventos.com', 'admin@lasopotaeventos.com')
ON CONFLICT (user_id) DO UPDATE SET
  onboarding_completed = EXCLUDED.onboarding_completed;

-- 6. Trigger automático para cualquier usuario futuro creado en Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email, full_name, role_id, is_sandbox_account, is_active)
  VALUES (
    NEW.id,
    NEW.email,
    CASE 
      WHEN NEW.email LIKE '%dev%' THEN 'Desarrollador (Pruebas)'
      ELSE 'Administrador La Sopota'
    END,
    (SELECT id FROM public.roles WHERE code = 'superadmin' LIMIT 1),
    (NEW.email LIKE '%dev%'),
    TRUE
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    role_id = EXCLUDED.role_id,
    is_active = TRUE;

  INSERT INTO public.user_onboarding_progress (user_id, onboarding_completed)
  VALUES (
    NEW.id,
    (NEW.email LIKE '%dev%')
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 7. Verificación final de perfiles y roles activos
SELECT up.id, up.email, up.full_name, r.name AS rol, up.is_sandbox_account AS es_pruebas
FROM public.user_profiles up
JOIN public.roles r ON r.id = up.role_id;
