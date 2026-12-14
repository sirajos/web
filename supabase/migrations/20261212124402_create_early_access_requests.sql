create table public.early_access_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  email text not null check (char_length(email) <= 320 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  academy text not null check (char_length(btrim(academy)) between 1 and 200),
  institution_type text not null check (char_length(institution_type) between 1 and 100),
  student_count text check (student_count is null or char_length(student_count) <= 50)
);

comment on table public.early_access_requests is 'Early-access requests submitted from the sirajos.com form. Website visitors can insert only; nobody can read through the public API.';

alter table public.early_access_requests enable row level security;

-- Public (anon) key: insert only, and only these columns. No select, update or delete.
revoke all on table public.early_access_requests from anon, authenticated;
grant insert (name, email, academy, institution_type, student_count) on table public.early_access_requests to anon;

create policy "Website visitors can submit early-access requests"
  on public.early_access_requests
  for insert
  to anon
  with check (true);
