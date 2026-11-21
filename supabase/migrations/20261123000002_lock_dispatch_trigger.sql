-- The push trigger function is called only by its trigger (same rule as the
-- other trigger functions in 20261114000001_lock_down_functions.sql).
revoke execute on function public.dispatch_notification_event() from public, anon, authenticated;
