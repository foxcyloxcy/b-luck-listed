-- Run after schema.sql and community.sql, only in the dedicated personal B-Luck-Listed DB.
begin;
create table public.contributor_profiles (
  user_id uuid primary key references auth.users(id) on delete restrict,
  public_id uuid not null unique default gen_random_uuid(),
  display_name text not null check (display_name=trim(display_name) and length(display_name) between 3 and 40 and display_name ~ '^[[:alpha:]][[:alnum:] ._-]*$' and lower(display_name) not in ('lucky llemos','admin','moderator','b-luck-listed','blucklisted','editorial desk')),
  created_at timestamptz not null default now()
);
create unique index contributor_display_name_unique on public.contributor_profiles(lower(display_name));
alter table public.contributor_profiles enable row level security;
revoke all on public.contributor_profiles from anon,authenticated;
grant select on public.contributor_profiles to authenticated;
grant insert(user_id,display_name) on public.contributor_profiles to authenticated;
create policy contributor_profile_read on public.contributor_profiles for select to authenticated using (user_id=(select auth.uid()) or (select auth.jwt()->'app_metadata'->>'journal_admin')='true');
create policy contributor_profile_create on public.contributor_profiles for insert to authenticated with check (user_id=(select auth.uid()));

-- Existing contributors get an unrelated, privacy-preserving pseudonym, never their account email or Auth ID.
insert into public.contributor_profiles(user_id,display_name)
select submitter_id, 'Contributor '||left(replace(gen_random_uuid()::text,'-',''),24) from (select distinct submitter_id from public.community_submissions) s
on conflict (user_id) do nothing;

alter table public.journal_entries add column contributor_id uuid, add column contributor_name text;
update public.journal_entries j set contributor_id=p.public_id,contributor_name=p.display_name
from public.community_submissions s join public.contributor_profiles p on p.user_id=s.submitter_id
where j.id=s.id and j.origin='community';

-- Require a chosen profile for all new submissions. The account cannot set its public key or write another user's profile.
alter policy community_insert_own on public.community_submissions with check (
  submitter_id=(select auth.uid()) and status='submitted' and consent and
  exists (select 1 from public.contributor_profiles p where p.user_id=(select auth.uid()))
);

create function bluck_private.set_public_contributor() returns trigger language plpgsql security invoker set search_path='' as $$
declare profile public.contributor_profiles%rowtype;
begin
  if new.origin='community' then
    if TG_OP='UPDATE' then
      if old.origin='community' then new.contributor_id:=old.contributor_id; new.contributor_name:=old.contributor_name; return new; end if;
    end if;
    select p.* into profile from public.community_submissions s join public.contributor_profiles p on p.user_id=s.submitter_id
    where s.id=new.id and s.status='verified' and s.verified_at is not null;
    if not found then raise exception 'Verified submission and contributor profile required'; end if;
    new.contributor_id:=profile.public_id; new.contributor_name:=profile.display_name;
  else
    new.contributor_id:=null; new.contributor_name:=null;
  end if;
  return new;
end $$;
revoke all on function bluck_private.set_public_contributor() from public,anon,authenticated;
create trigger journal_public_contributor before insert or update of origin,contributor_id,contributor_name on public.journal_entries for each row execute function bluck_private.set_public_contributor();
commit;
