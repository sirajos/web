-- Email hello@sirajos.com about each new early-access request.
-- After every insert, Postgres calls the notify-early-access Edge Function
-- through pg_net. The function emails the requests whose notified_at is still
-- null and stamps them; failed sends are set back to null and retried.

alter table public.early_access_requests
  add column notified_at timestamptz;

comment on column public.early_access_requests.notified_at is
  'When the notification email to hello@sirajos.com was sent. Null means not sent yet.';

-- Requests that arrived before notifications existed have already been seen.
update public.early_access_requests
  set notified_at = created_at
  where notified_at is null;

create extension if not exists pg_net with schema extensions;

create function public.notify_early_access_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- pg_net queues the call and sends it after the insert commits,
  -- so a visitor's submission never waits on email.
  perform net.http_post(
    url := 'https://yvcaivbmmmgicakchlow.supabase.co/functions/v1/notify-early-access',
    body := '{}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 10000
  );
  return null;
end;
$$;

revoke all on function public.notify_early_access_request() from public, anon, authenticated;

create trigger notify_early_access_request
  after insert on public.early_access_requests
  for each statement
  execute function public.notify_early_access_request();
