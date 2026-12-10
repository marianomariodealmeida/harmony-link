-- Harmony Link · optional scheduled jobs
-- Run after enabling pg_cron in the Supabase Dashboard (Database → Extensions).
-- Times are UTC. Brazil is UTC-3, so 03:00 UTC = 00:00 in Brasília.

-- Enable pg_cron first at Supabase Dashboard → Database → Extensions.

-- Expire Premium memberships and vouchers every day at 03:10 UTC.
select cron.schedule(
  'harmony-expire-memberships',
  '10 3 * * *',
  $$select public.expire_memberships();$$
);

-- Complete finished events, send 24h reminders and open the 12h review window.
select cron.schedule(
  'harmony-event-lifecycle',
  '*/15 * * * *',
  $$select public.process_event_lifecycle();$$
);

-- Process pending e-mail/push deliveries every minute.
-- Replace the URL and secret with your project values before running.
-- select cron.schedule(
--   'harmony-dispatch-notifications',
--   '* * * * *',
--   $$
--     select net.http_post(
--       url := 'https://<project-ref>.supabase.co/functions/v1/dispatch-notifications',
--       headers := jsonb_build_object(
--         'Content-Type', 'application/json',
--         'x-cron-secret', '<CRON_SECRET>'
--       ),
--       body := '{}'::jsonb
--     );
--   $$
-- );

-- Release protected payments after the event. Requires your gateway secret.
-- select cron.schedule(
--   'harmony-release-payments',
--   '0 12 * * *',
--   $$
--     select net.http_post(
--       url := 'https://<project-ref>.supabase.co/functions/v1/release-payments',
--       headers := jsonb_build_object(
--         'Content-Type', 'application/json',
--         'x-cron-secret', '<CRON_SECRET>'
--       ),
--       body := '{}'::jsonb
--     );
--   $$
-- );

-- Refund cancelled paid events before any payout happens.
-- select cron.schedule(
--   'harmony-process-refunds',
--   '*/10 * * * *',
--   $$
--     select net.http_post(
--       url := 'https://<project-ref>.supabase.co/functions/v1/process-refunds',
--       headers := jsonb_build_object(
--         'Content-Type', 'application/json',
--         'x-cron-secret', '<CRON_SECRET>'
--       ),
--       body := '{}'::jsonb
--     );
--   $$
-- );
