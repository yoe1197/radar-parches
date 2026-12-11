-- Sincroniza KEV + EPSS cada 6 horas (CISA publica a diario; EPSS se recalcula a diario).
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule(
  'sync-kev-6h',
  '7 */6 * * *',
  $$ select net.http_post(url := 'https://izvbgppeceoafcgeuywx.supabase.co/functions/v1/sync-kev', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb) $$
);
