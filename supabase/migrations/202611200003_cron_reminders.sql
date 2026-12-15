-- ============================================================================
-- La Sopota Eventos — Migración 0003: Recordatorios Automáticos con pg_cron
-- Ejecuta daily-reminders todos los días a las 7:00 AM Hora Honduras (13:00 UTC)
-- Requiere habilitar extensiones pg_cron y pg_net en Supabase Dashboard.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Reemplazar <TU_PROYECTO> y <SERVICE_ROLE_KEY> al activar en producción (o usar Supabase Vault)
/*
SELECT cron.schedule(
  'lasopota-daily-reminders',
  '0 13 * * *',
  $$
  SELECT net.http_post(
    url := 'https://<TU_PROYECTO>.supabase.co/functions/v1/daily-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <SERVICE_ROLE_KEY>'
    ),
    body := '{}'::jsonb
  );
  $$
);
*/
