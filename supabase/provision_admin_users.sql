-- ============================================================================
-- La Sopota Eventos — Provisionamiento de Usuarios Administradores
-- Vincula los usuarios creados en Supabase Auth con los perfiles RBAC
-- ============================================================================

-- 1. Insertar perfiles vinculando automáticamente por email desde auth.users
INSERT INTO public.user_profiles (id, email, full_name, role_id, is_sandbox_account, is_active)
SELECT 
  u.id,
  u.email,
  CASE 
    WHEN u.email = 'dev@lasopotaeventos.com' THEN 'Desarrollador (Pruebas)'
    ELSE 'Administrador La Sopota'
  END AS full_name,
  (SELECT id FROM public.roles WHERE code = 'superadmin') AS role_id,
  (u.email = 'dev@lasopotaeventos.com') AS is_sandbox_account,
  TRUE AS is_active
FROM auth.users u
WHERE u.email IN ('dev@lasopotaeventos.com', 'admin@lasopotaeventos.com')
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  role_id = EXCLUDED.role_id,
  full_name = EXCLUDED.full_name,
  is_sandbox_account = EXCLUDED.is_sandbox_account,
  is_active = TRUE;

-- 2. Progreso de Onboarding:
-- - dev: onboarding_completed = TRUE (para que no te bloquee en tus pruebas técnicas)
-- - admin: onboarding_completed = FALSE (para que al cliente se le active el tutorial semi-obligatorio)
INSERT INTO public.user_onboarding_progress (user_id, onboarding_completed)
SELECT 
  u.id, 
  (u.email = 'dev@lasopotaeventos.com') AS onboarding_completed
FROM auth.users u
WHERE u.email IN ('dev@lasopotaeventos.com', 'admin@lasopotaeventos.com')
ON CONFLICT (user_id) DO UPDATE SET
  onboarding_completed = EXCLUDED.onboarding_completed;

-- Verificación: Muestra los usuarios vinculados y su rol
SELECT 
  up.id, 
  up.email, 
  up.full_name, 
  r.name AS rol, 
  up.is_sandbox_account AS es_pruebas,
  op.onboarding_completed AS tutorial_visto
FROM public.user_profiles up
JOIN public.roles r ON r.id = up.role_id
LEFT JOIN public.user_onboarding_progress op ON op.user_id = up.id;
