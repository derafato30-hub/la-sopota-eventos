# Guía de Configuración de Supabase — La Sopota Eventos

## 1. Crear Proyecto en Supabase (Plan Gratuito $0/mes)
1. Crea un proyecto nuevo en [supabase.com](https://supabase.com).
2. Copia `.env.example` a `.env` en la raíz del proyecto y completa:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

## 2. Ejecutar Migraciones y Seed
En el **SQL Editor** de Supabase (o mediante Supabase CLI `supabase db push`), ejecuta en orden estricto:
1. `supabase/migrations/202611200001_initial_schema.sql`
2. `supabase/migrations/202611200002_rls_rbac_triggers.sql`
3. `supabase/seed.sql`

## 3. Provisionar las 2 Cuentas Iniciales (Pruebas + Cliente Real)
Crea los 2 usuarios en **Authentication → Users → Add user** y luego ejecuta este SQL reemplazando los dos UUIDs generados:

```sql
-- 1) Cuenta Desarrollador / Pruebas (Sandbox Superadmin)
INSERT INTO public.user_profiles (id, email, full_name, role_id, is_sandbox_account)
VALUES (
  '<UUID_CUENTA_DESARROLLADOR>',
  'dev@lasopotaeventos.com',
  'Desarrollador (Pruebas)',
  (SELECT id FROM public.roles WHERE code = 'superadmin'),
  TRUE
);

INSERT INTO public.user_onboarding_progress (user_id, onboarding_completed)
VALUES ('<UUID_CUENTA_DESARROLLADOR>', TRUE);

-- 2) Cuenta Real del Cliente (Administrador Oficial — Dispara Tutorial Semi-Obligatorio)
INSERT INTO public.user_profiles (id, email, full_name, role_id, is_sandbox_account)
VALUES (
  '<UUID_CUENTA_CLIENTE>',
  'admin@lasopotaeventos.com',
  'Administrador La Sopota',
  (SELECT id FROM public.roles WHERE code = 'superadmin'),
  FALSE
);

INSERT INTO public.user_onboarding_progress (user_id, onboarding_completed)
VALUES ('<UUID_CUENTA_CLIENTE>', FALSE);
```

## 4. Activar Edge Functions y Notificaciones Push (VAPID + `pg_cron`)
1. Genera tu par de llaves VAPID gratuitas:
   ```bash
   npx web-push generate-vapid-keys
   ```
2. Guarda `VITE_VAPID_PUBLIC_KEY` en tu `.env` (y en Vercel).
3. Carga los secretos en Supabase y despliega las 4 funciones:
   ```bash
   supabase secrets set VAPID_PUBLIC_KEY="<PUBLIC>" VAPID_PRIVATE_KEY="<PRIVATE>" VAPID_SUBJECT="mailto:admin@lasopotaeventos.com"
   supabase functions deploy create-order
   supabase functions deploy track-interaction
   supabase functions deploy send-push
   supabase functions deploy daily-reminders
   ```
4. Activa el recordatorio diario de las 7:00 AM ejecutando `supabase/migrations/202611200003_cron_reminders.sql`.

