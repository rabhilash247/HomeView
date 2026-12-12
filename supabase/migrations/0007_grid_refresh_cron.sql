-- Scheduled grid-refresh job (every 30 minutes via pg_cron + pg_net)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Configure your project URL & service key via Vault before enabling in production:
-- SELECT vault.create_secret('https://<project-ref>.supabase.co', 'homeview_project_url');
-- SELECT vault.create_secret('<service-role-key>', 'homeview_service_role_key');
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'homeview-grid-refresh-30m',
      '*/30 * * * *',
      $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'homeview_project_url' LIMIT 1) || '/functions/v1/grid-refresh',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'homeview_service_role_key' LIMIT 1)
        ),
        body := '{}'::jsonb
      );
      $cron$
    );
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron schedule skipped in local environment: %', SQLERRM;
END $$;
