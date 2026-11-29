-- Initial schema for a NEW, dedicated B-Luck-Listed Supabase project only.
-- Do not apply this to a workplace or unrelated project.
begin;
create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  brand text not null check (length(trim(brand)) between 1 and 160),
  branch text not null check (length(trim(branch)) between 1 and 160),
  city text not null check (length(trim(city)) between 1 and 160),
  address text not null default '',
  category text not null check (category in ('Restaurant','Cafe','Hotel','Attraction','Shop','Other')),
  visit_date date not null,
  title text not null check (length(trim(title)) between 1 and 250),
  note text not null check (length(trim(note)) between 1 and 20000),
  overall smallint not null check (overall between 1 and 5),
  scores jsonb not null check (jsonb_typeof(scores) = 'object'),
  dishes jsonb not null default '[]'::jsonb check (jsonb_typeof(dishes) = 'array'),
  wait_minutes integer check (wait_minutes >= 0),
  spent numeric(12,2) check (spent >= 0),
  source_url text not null default '' check (source_url = '' or source_url ~ '^https?://'),
  status text not null default 'draft' check (status in ('draft','published')),
  resolved boolean not null default false,
  update_note text not null default '',
  created_at timestamptz not null default now(),
  constraint negative_only check (status = 'draft' or overall <= 3 or jsonb_path_exists(dishes, '$[*] ? (@.rating <= 2)')),
  constraint resolution_requires_note check (not resolved or length(trim(update_note)) > 0)
);
create index journal_public_date_idx on public.journal_entries (visit_date desc) where status = 'published';
alter table public.journal_entries enable row level security;
revoke all on public.journal_entries from anon, authenticated;
grant select on public.journal_entries to anon, authenticated;
grant insert, update, delete on public.journal_entries to authenticated;
create policy public_published_notes on public.journal_entries for select to anon, authenticated using (status = 'published');
-- Only trusted server-managed app metadata grants owner access; user_metadata is never used.
create policy owner_manage_notes on public.journal_entries for all to authenticated
  using ((select auth.jwt()->'app_metadata'->>'journal_admin') = 'true')
  with check ((select auth.jwt()->'app_metadata'->>'journal_admin') = 'true');
commit;
