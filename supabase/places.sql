-- Dedicated personal B-Luck-Listed project. Apply after community.sql and contributor_rankings.sql.
begin;
create function public.catalog_key(value text) returns text language sql immutable strict security invoker set search_path='' as $$
  select lower(regexp_replace(btrim(translate(normalize(value,NFKC), '’‘', chr(39)||chr(39))), '\s+', ' ', 'g'))
$$;
create table public.places (
  id uuid primary key default gen_random_uuid(),
  brand text not null, branch text not null, city text not null,
  category text not null check(category in ('Restaurant','Cafe','Hotel','Attraction','Shop','Other')),
  address text not null default '', source_url text not null default '', directory_listing boolean not null default false,
  brand_key text generated always as (public.catalog_key(brand)) stored,
  branch_key text generated always as (public.catalog_key(branch)) stored,
  city_key text generated always as (public.catalog_key(city)) stored,
  unique(brand_key,branch_key,city_key)
);
create table public.place_foods (
  id uuid primary key default gen_random_uuid(), place_id uuid not null references public.places(id) on delete restrict,
  name text not null, food_key text generated always as (public.catalog_key(name)) stored,
  unique(place_id,food_key)
);
alter table public.journal_entries add column place_id uuid references public.places(id) on delete restrict;
create index journal_place_status_idx on public.journal_entries(place_id,status);
create table public.review_food_ratings (
  review_id uuid not null references public.journal_entries(id) on delete cascade,
  food_id uuid not null references public.place_foods(id) on delete restrict,
  rating numeric(4,2) not null check(rating between 1 and 5),
  primary key(review_id,food_id)
);
create index review_food_food_id_idx on public.review_food_ratings(food_id);

-- Only already sourced neutral directory listings are seeded. Never seed invented reviews or menu ratings.
insert into public.places(brand,branch,city,category,address,source_url,directory_listing) values
('KFC','Robinsons Angeles','Angeles','Restaurant','Robinsons Place Angeles, MacArthur Highway, Balibago, Pampanga','https://www.kfc.com.ph/stores',true),
('KFC','San Fernando','San Fernando','Restaurant','Jose Abad Santos Avenue, Dolores, San Fernando, Pampanga','https://www.kfc.com.ph/stores',true),
('KFC','SM San Fernando','San Fernando','Restaurant','Unit 101, Ground floor, V. Tiomico Street, Poblacion, San Fernando, Pampanga','https://www.kfc.com.ph/stores',true),
('KFC','Nepomall Angeles','Angeles','Restaurant','Nepomall, Dona Teresa Avenue at St. Joseph, Angeles, Pampanga','https://www.kfc.com.ph/stores',true),
('KFC','Telabastagan','San Fernando','Restaurant','Telabastagan, Pampanga','https://www.kfc.com.ph/stores',true),
('Jollibee','San Fernando Pampanga','San Fernando','Restaurant','V. Tiomico Street, Santo Rosario, San Fernando, Pampanga','https://order.jollibee.com/en/ph/stores/jollibee-san-fernando-pampanga',true),
('Jollibee','SM Pampanga','San Fernando','Restaurant','Level 1, SM City Pampanga Main, J. Abad Santos Avenue, San Jose','https://order.jollibee.com/en/ph/stores/jollibee-sm-pampanga',true),
('Jollibee','SM Pampanga Annex','San Fernando','Restaurant','Level 1, SM City Pampanga Annex, J. Abad Santos Avenue, Dolores','https://order.jollibee.com/en/ph/stores/jollibee-sm-pampanga-annex',true),
('Jollibee','Angeles','Angeles','Restaurant','J.P. Rizal Street at Miranda Street, San Nicolas, Angeles, Pampanga','https://order.jollibee.com/en/ph/stores/jollibee-angeles',true),
('McDonald’s','Capital Town','San Fernando','Restaurant','Capital Town, San Fernando, Pampanga','https://www.megaworldcorp.com/investors/sites/investors/files/2021-06/MEG%202020%20Annual%20Report.pdf',true),
('McDonald’s','Saguin','San Fernando','Restaurant','MacArthur Highway, Saguin, San Fernando, Pampanga','https://cityofsanfernando.gov.ph/wp-content/uploads/2026/03/BUSINESS-MASTERLIST-AS-OF-FEBRUARY-27-2026-1.pdf',true),
('McDonald’s','Sindalan','San Fernando','Restaurant','MacArthur Highway, Sindalan, San Fernando, Pampanga','https://cityofsanfernando.gov.ph/wp-content/uploads/2026/03/BUSINESS-MASTERLIST-AS-OF-FEBRUARY-27-2026-1.pdf',true),
('Wendy’s','SM Clark','Angeles','Restaurant','SM City Clark, Angeles, Pampanga','https://wendys.com.ph/tools/locations/regions/pampanga',true),
('Wendy’s','Friendship Highway','Angeles','Restaurant','Friendship Highway, Villa Manuela Compound, Angeles, Pampanga','https://wendys.com.ph/tools/locations/regions/pampanga',true),
('Wendy’s','San Fernando Pampanga','San Fernando','Restaurant','Jose Abad Santos Road, San Fernando, Pampanga','https://wendys.com.ph/tools/locations/regions/pampanga',true),
('Wendy’s','Sindalan','San Fernando','Restaurant','MacArthur Highway, Brgy. Sindalan, San Fernando, Pampanga','https://wendys.com.ph/tools/locations/regions/pampanga',true),
('Wendy’s','Phoenix Dau','Mabalacat','Restaurant','Phoenix Dau, McArthur Highway corner Dau Access Road, Pampanga','https://wendys.com.ph/tools/locations/regions/pampanga',true),
('Wendy’s','Guagua','Guagua','Restaurant','Olongapo–Gapan Road, San Mattias, Guagua, Pampanga','https://wendys.com.ph/tools/locations/regions/pampanga',true),
('Wendy’s','Mexico Pampanga','Mexico','Restaurant','Shell North Luzon Expressway, Mexico, Pampanga','https://wendys.com.ph/tools/locations/regions/pampanga',true);

-- The original verified journal remains canonical. The FK and food rows are maintained atomically by publication edits.
create function bluck_private.attach_place() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.status='published' then
    insert into public.places(brand,branch,city,category,address,source_url) values(new.brand,new.branch,new.city,new.category,new.address,new.source_url)
      on conflict (brand_key,branch_key,city_key) do update set brand=public.places.brand returning id into new.place_id;
  else new.place_id:=null; end if;
  return new;
end $$;
create function bluck_private.sync_place_foods() returns trigger language plpgsql security invoker set search_path='' as $$
declare item record; item_id uuid;
begin
  delete from public.review_food_ratings where review_id=new.id;
  if new.status='published' and new.place_id is not null then
    for item in select min(d->>'name') as name, avg((d->>'rating')::numeric) as rating from jsonb_array_elements(new.dishes) d group by public.catalog_key(d->>'name') loop
      insert into public.place_foods(place_id,name) values(new.place_id,item.name) on conflict(place_id,food_key) do update set name=public.place_foods.name returning id into item_id;
      insert into public.review_food_ratings(review_id,food_id,rating) values(new.id,item_id,item.rating);
    end loop;
  end if;
  return new;
end $$;
revoke all on function bluck_private.attach_place(),bluck_private.sync_place_foods() from public,anon,authenticated;
create trigger journal_attach_place before insert or update of status,brand,branch,city,category,place_id on public.journal_entries for each row execute function bluck_private.attach_place();
create trigger journal_sync_foods after insert or update of status,dishes,brand,branch,city,place_id on public.journal_entries for each row execute function bluck_private.sync_place_foods();
-- Backfill existing published records; drafts remain private and do not create catalog rows.
update public.journal_entries set status=status where status='published';

alter table public.places enable row level security;
alter table public.place_foods enable row level security;
alter table public.review_food_ratings enable row level security;
revoke all on public.places,public.place_foods,public.review_food_ratings from anon,authenticated;
grant select on public.places,public.place_foods,public.review_food_ratings to anon,authenticated;
grant insert,update,delete on public.places,public.place_foods,public.review_food_ratings to authenticated;
create policy place_public_read on public.places for select to anon,authenticated using (directory_listing or exists(select 1 from public.journal_entries j where j.place_id=places.id and j.status='published'));
create policy place_owner_manage on public.places for all to authenticated using ((select auth.jwt()->'app_metadata'->>'journal_admin')='true') with check ((select auth.jwt()->'app_metadata'->>'journal_admin')='true');
create policy food_public_read on public.place_foods for select to anon,authenticated using (exists(select 1 from public.review_food_ratings r join public.journal_entries j on j.id=r.review_id where r.food_id=place_foods.id and j.status='published'));
create policy food_owner_manage on public.place_foods for all to authenticated using ((select auth.jwt()->'app_metadata'->>'journal_admin')='true') with check ((select auth.jwt()->'app_metadata'->>'journal_admin')='true');
create policy food_rating_public_read on public.review_food_ratings for select to anon,authenticated using (exists(select 1 from public.journal_entries j where j.id=review_food_ratings.review_id and j.status='published'));
create policy food_rating_owner_manage on public.review_food_ratings for all to authenticated using ((select auth.jwt()->'app_metadata'->>'journal_admin')='true') with check ((select auth.jwt()->'app_metadata'->>'journal_admin')='true');

-- Public analytic projections respect RLS and explicitly exclude improved, withdrawn and draft reviews.
create view public.place_rating_summary with (security_invoker=true) as
select p.id as place_id, count(j.id) as review_count, avg(j.overall) as overall_average,
  avg((select avg((s.value#>>'{}')::numeric) from jsonb_each(j.scores) s)) as criteria_average
from public.places p left join public.journal_entries j on j.place_id=p.id and j.status='published' and not j.resolved group by p.id;
create view public.place_criterion_summary with (security_invoker=true) as
select j.place_id, s.key as criterion, count(*) as review_count, avg((s.value#>>'{}')::numeric) as average_score
from public.journal_entries j cross join lateral jsonb_each(j.scores) s where j.status='published' and not j.resolved and j.place_id is not null group by j.place_id,s.key;
create view public.place_food_summary with (security_invoker=true) as
select f.place_id,f.id as food_id,f.name,count(r.review_id) as review_count,avg(r.rating) as average_score
from public.place_foods f join public.review_food_ratings r on r.food_id=f.id join public.journal_entries j on j.id=r.review_id
where j.status='published' and not j.resolved group by f.place_id,f.id,f.name;
revoke all on public.place_rating_summary,public.place_criterion_summary,public.place_food_summary from anon,authenticated;
grant select on public.place_rating_summary,public.place_criterion_summary,public.place_food_summary to anon,authenticated;
commit;
