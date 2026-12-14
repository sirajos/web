-- Cap how many early-access requests the database accepts. The form's key is
-- public, so a script could post straight to the API and, through the alert
-- trigger, send one email per row. Real sign-ups stay far below these limits;
-- past them, inserts fail and the form shows its "please email us" message.

create index early_access_requests_created_at_idx
  on public.early_access_requests (created_at);

create function public.limit_early_access_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Take inserts one at a time so parallel requests can't all slip under the cap.
  perform pg_advisory_xact_lock('public.early_access_requests'::regclass::oid::bigint);

  if (select count(*) from public.early_access_requests
      where created_at > now() - interval '1 hour') >= 30
    or (select count(*) from public.early_access_requests
        where created_at > now() - interval '1 day') >= 100
  then
    -- PostgREST turns SQLSTATE PTxxx into HTTP status xxx.
    raise sqlstate 'PT429'
      using message = 'Too many early-access requests right now. Please try again later.';
  end if;

  return new;
end;
$$;

comment on function public.limit_early_access_requests() is
  'Refuses new early-access requests past 30 an hour or 100 a day (spam cap).';

revoke all on function public.limit_early_access_requests() from public, anon, authenticated;

create trigger limit_early_access_requests
  before insert on public.early_access_requests
  for each row execute function public.limit_early_access_requests();
