-- Apply AFTER schema.sql, exclusively in the dedicated PERSONAL B-Luck-Listed project.
-- Community submissions are private; publication is an atomic admin-controlled operation.
begin;

alter table public.journal_entries
  add column origin text not null default 'personal' check (origin in ('personal','community')),
  add column verification_method text check (verification_method in ('independent_revisit','independent_corroboration')),
  add column verification_summary text,
  add column verified_at timestamptz,
  add constraint community_badge_requires_verification check (
    origin = 'personal' or (verification_method is not null and verified_at is not null and length(trim(coalesce(verification_summary,''))) >= 10)
  );

create function public.valid_community_payload(p jsonb) returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare d jsonb; item jsonb; required_scores text[]; k text; overall numeric; low_dish boolean := false;
begin
  if jsonb_typeof(p) <> 'object' or octet_length(p::text) > 65536 then return false; end if;
  if not (p ?& array['brand','branch','city','category','visit_date','title','note','overall','scores','dishes']) then return false; end if;
  foreach k in array array['brand','branch','city','title','note'] loop
    if jsonb_typeof(p->k) is distinct from 'string' then return false; end if;
  end loop;
  if length(trim(p->>'brand')) not between 1 and 160 or length(trim(p->>'branch')) not between 1 and 160 or length(trim(p->>'city')) not between 1 and 160 or length(trim(p->>'title')) not between 1 and 250 or length(trim(p->>'note')) not between 20 and 20000 then return false; end if;
  if (p->>'visit_date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or (p->>'visit_date')::date is null then return false; end if;
  required_scores := case p->>'category' when 'Restaurant' then array['Food','Service','Cleanliness','Value'] when 'Cafe' then array['Food','Service','Cleanliness','Value'] when 'Hotel' then array['Comfort','Service','Cleanliness','Value'] when 'Attraction' then array['Experience','Facilities','Accessibility','Value'] when 'Shop' then array['Product','Service','Cleanliness','Value'] when 'Other' then array['Experience','Service','Cleanliness','Value'] else null end;
  if required_scores is null or jsonb_typeof(p->'scores') is distinct from 'object' or jsonb_typeof(p->'overall') is distinct from 'number' then return false; end if;
  overall := (p->>'overall')::numeric;
  if overall < 1 or overall > 5 or overall <> trunc(overall) or not ((p->'scores') ?& required_scores) or (select count(*) from jsonb_object_keys(p->'scores')) <> 4 then return false; end if;
  foreach k in array required_scores loop
    item := p->'scores'->k;
    if jsonb_typeof(item) is distinct from 'number' or (item::text)::numeric not between 1 and 5 or (item::text)::numeric <> trunc((item::text)::numeric) then return false; end if;
  end loop;
  if jsonb_typeof(p->'dishes') is distinct from 'array' or jsonb_array_length(p->'dishes') > 20 then return false; end if;
  if p->>'category' not in ('Restaurant','Cafe') and jsonb_array_length(p->'dishes') > 0 then return false; end if;
  for d in select value from jsonb_array_elements(p->'dishes') loop
    if jsonb_typeof(d) is distinct from 'object' or jsonb_typeof(d->'name') is distinct from 'string' or length(trim(d->>'name')) not between 1 and 160 or jsonb_typeof(d->'rating') is distinct from 'number' or (d->>'rating')::numeric not between 1 and 5 or (d->>'rating')::numeric <> trunc((d->>'rating')::numeric) then return false; end if;
    if (d->>'rating')::numeric <= 2 then low_dish := true; end if;
    if d->>'price' is not null and (jsonb_typeof(d->'price') is distinct from 'number' or (d->>'price')::numeric < 0 or (d->>'price')::numeric > 9999999999.99) then return false; end if;
  end loop;
  if p->>'spent' is not null and (jsonb_typeof(p->'spent') is distinct from 'number' or (p->>'spent')::numeric not between 0 and 9999999999.99) then return false; end if;
  if p->>'wait_minutes' is not null and (jsonb_typeof(p->'wait_minutes') is distinct from 'number' or (p->>'wait_minutes')::numeric not between 0 and 10080 or (p->>'wait_minutes')::numeric <> trunc((p->>'wait_minutes')::numeric)) then return false; end if;
  return overall <= 3 or low_dish;
exception when others then return false;
end $$;

create table public.community_submissions (
  id uuid primary key default gen_random_uuid(),
  submitter_id uuid not null references auth.users(id) on delete restrict,
  entry jsonb not null check (public.valid_community_payload(entry)),
  consent boolean not null check (consent),
  status text not null default 'submitted' check (status in ('submitted','needs_evidence','evidence_reviewed','verified','rejected','published','withdrawn')),
  feedback text not null default '',
  evidence_review_note text not null default '',
  evidence_count_at_request integer not null default 0 check (evidence_count_at_request between 0 and 5),
  verification_method text check (verification_method in ('independent_revisit','independent_corroboration')),
  verification_summary text not null default '',
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_visit_date check ((entry->>'visit_date')::date <= (now() at time zone 'Asia/Manila')::date),
  constraint evidence_review_required check (status not in ('evidence_reviewed','verified','published') or length(trim(evidence_review_note)) >= 10),
  constraint independent_verification_required check (status not in ('verified','published') or (verification_method is not null and verified_at is not null and length(trim(verification_summary)) >= 10))
);
create index community_submitter_created_idx on public.community_submissions(submitter_id,created_at desc);
create index community_moderation_idx on public.community_submissions(status,created_at desc);
alter table public.community_submissions enable row level security;
revoke all on public.community_submissions from anon, authenticated;
grant select on public.community_submissions to authenticated;
grant insert (id,submitter_id,entry,consent) on public.community_submissions to authenticated;
grant update on public.community_submissions to authenticated;
create policy community_read_own on public.community_submissions for select to authenticated using (submitter_id = (select auth.uid()));
create policy community_insert_own on public.community_submissions for insert to authenticated with check (submitter_id = (select auth.uid()) and status = 'submitted' and consent);
create policy community_admin_read on public.community_submissions for select to authenticated using ((select auth.jwt()->'app_metadata'->>'journal_admin') = 'true');
create policy community_admin_update on public.community_submissions for update to authenticated using ((select auth.jwt()->'app_metadata'->>'journal_admin') = 'true') with check ((select auth.jwt()->'app_metadata'->>'journal_admin') = 'true');

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
  values ('submission-evidence','submission-evidence',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf']);
create policy community_evidence_read on storage.objects for select to authenticated using (
  bucket_id = 'submission-evidence' and (
    (select auth.jwt()->'app_metadata'->>'journal_admin') = 'true' or
    exists (select 1 from public.community_submissions s where s.submitter_id=(select auth.uid()) and split_part(name,'/',1)=s.submitter_id::text and split_part(name,'/',2)=s.id::text)
  )
);
create policy community_evidence_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'submission-evidence' and name ~ '^[^/]+/[^/]+/evidence-[1-5]$' and
  exists (select 1 from public.community_submissions s where s.submitter_id=(select auth.uid()) and s.status in ('submitted','needs_evidence') and split_part(name,'/',1)=s.submitter_id::text and split_part(name,'/',2)=s.id::text)
);
-- No contributor update/delete policy: evidence is append-only, with five unique slots.

create function public.review_community_submission(submission_id uuid, review_action text, review_note text, verification_kind text default null) returns void language plpgsql security invoker set search_path = '' as $$
declare s public.community_submissions%rowtype; n integer; explanation text := trim(coalesce(review_note,''));
begin
  if (auth.jwt()->'app_metadata'->>'journal_admin') is distinct from 'true' then raise exception 'Owner access required'; end if;
  if length(explanation) not between 10 and 5000 then raise exception 'Review explanation must be 10–5000 characters'; end if;
  select * into s from public.community_submissions where id=submission_id for update;
  if not found then raise exception 'Submission not found'; end if;
  select count(*) into n from storage.objects where bucket_id='submission-evidence' and split_part(name,'/',1)=s.submitter_id::text and split_part(name,'/',2)=s.id::text and split_part(name,'/',3) ~ '^evidence-[1-5]$';
  if review_action='request_evidence' and s.status in ('submitted','evidence_reviewed') and n < 5 then
    update public.community_submissions set status='needs_evidence',feedback=explanation,evidence_review_note='',evidence_count_at_request=n,verification_method=null,verification_summary='',verified_at=null,updated_at=now() where id=s.id;
  elsif review_action='accept_evidence' and s.status='submitted' and n > 0 then
    update public.community_submissions set status='evidence_reviewed',feedback=explanation,evidence_review_note=explanation,updated_at=now() where id=s.id;
  elsif review_action='verify' and s.status='evidence_reviewed' and verification_kind in ('independent_revisit','independent_corroboration') then
    update public.community_submissions set status='verified',feedback='Independent verification complete. Awaiting publication.',verification_method=verification_kind,verification_summary=explanation,verified_at=now(),updated_at=now() where id=s.id;
  elsif review_action='reject' and s.status in ('submitted','needs_evidence','evidence_reviewed','verified') then
    update public.community_submissions set status='rejected',feedback=explanation,updated_at=now() where id=s.id;
  else raise exception 'Invalid review transition or missing evidence'; end if;
end $$;

-- Narrow, non-exposed helper: contributors may resubmit their OWN request only after adding evidence.
create schema if not exists bluck_private;
revoke all on schema bluck_private from public;
grant usage on schema bluck_private to authenticated;
create function bluck_private.resubmit_own(submission_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare s public.community_submissions%rowtype; n integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select * into s from public.community_submissions where id=submission_id and submitter_id=auth.uid() and status='needs_evidence' for update;
  if not found then raise exception 'No matching request awaiting evidence'; end if;
  select count(*) into n from storage.objects where bucket_id='submission-evidence' and split_part(name,'/',1)=s.submitter_id::text and split_part(name,'/',2)=s.id::text and split_part(name,'/',3) ~ '^evidence-[1-5]$';
  if n <= s.evidence_count_at_request then raise exception 'Add new evidence before resubmitting'; end if;
  update public.community_submissions set status='submitted',feedback='',updated_at=now() where id=s.id;
end $$;
revoke all on function bluck_private.resubmit_own(uuid) from public, anon;
grant execute on function bluck_private.resubmit_own(uuid) to authenticated;
create function public.resubmit_community_submission(submission_id uuid) returns void language sql security invoker set search_path = '' as $$ select bluck_private.resubmit_own(submission_id) $$;

create function public.publish_community_submission(submission_id uuid, public_title text, public_note text) returns void language plpgsql security invoker set search_path = '' as $$
declare s public.community_submissions%rowtype; p jsonb; dishes_public jsonb;
begin
  if (auth.jwt()->'app_metadata'->>'journal_admin') is distinct from 'true' then raise exception 'Owner access required'; end if;
  select * into s from public.community_submissions where id=submission_id for update;
  if not found or s.status<>'verified' or s.verified_at is null then raise exception 'Complete both verification steps first'; end if;
  p := s.entry;
  select coalesce(jsonb_agg(jsonb_build_object('name',d->>'name','rating',(d->>'rating')::integer,'price',d->'price','note','')),'[]'::jsonb) into dishes_public from jsonb_array_elements(p->'dishes') d;
  insert into public.journal_entries(id,brand,branch,city,address,category,visit_date,title,note,overall,scores,dishes,wait_minutes,spent,source_url,status,resolved,update_note,origin,verification_method,verification_summary,verified_at)
    values(s.id,p->>'brand',p->>'branch',p->>'city','',p->>'category',(p->>'visit_date')::date,trim(public_title),trim(public_note),(p->>'overall')::integer,p->'scores',dishes_public,(p->>'wait_minutes')::integer,(p->>'spent')::numeric,'','published',false,'','community',s.verification_method,s.verification_summary,s.verified_at);
  update public.community_submissions set status='published',feedback='Your verified field note is published.',updated_at=now() where id=s.id;
end $$;

create function public.follow_up_community_submission(submission_id uuid, follow_up_action text, follow_up_note text) returns void language plpgsql security invoker set search_path = '' as $$
declare s public.community_submissions%rowtype; explanation text := trim(coalesce(follow_up_note,''));
begin
  if (auth.jwt()->'app_metadata'->>'journal_admin') is distinct from 'true' then raise exception 'Owner access required'; end if;
  if length(explanation) not between 10 and 5000 then raise exception 'Follow-up explanation must be 10–5000 characters'; end if;
  select * into s from public.community_submissions where id=submission_id for update;
  if not found or s.status<>'published' then raise exception 'A published submission is required'; end if;
  if follow_up_action='improved' then
    update public.journal_entries set resolved=true,update_note=explanation where id=s.id and origin='community' and status='published';
    if not found then raise exception 'Published journal entry missing'; end if;
    update public.community_submissions set feedback=explanation,updated_at=now() where id=s.id;
  elsif follow_up_action='withdraw' then
    update public.journal_entries set status='draft' where id=s.id and origin='community' and status='published';
    if not found then raise exception 'Published journal entry missing'; end if;
    update public.community_submissions set status='withdrawn',feedback=explanation,updated_at=now() where id=s.id;
  else raise exception 'Unknown follow-up action'; end if;
end $$;
revoke all on function public.review_community_submission(uuid,text,text,text), public.resubmit_community_submission(uuid), public.publish_community_submission(uuid,text,text), public.follow_up_community_submission(uuid,text,text) from public, anon;
grant execute on function public.review_community_submission(uuid,text,text,text), public.resubmit_community_submission(uuid), public.publish_community_submission(uuid,text,text), public.follow_up_community_submission(uuid,text,text) to authenticated;
commit;
