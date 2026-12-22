select cron.schedule(
  'blackglass-scheduled-scans',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://kvnzcqtkkguuftrirsew.supabase.co/functions/v1/scheduled-scan-runner',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select value from private.cron_secrets where name = 'scheduled_scan_runner')),
    body := '{}'::jsonb
  );
  $$
);
