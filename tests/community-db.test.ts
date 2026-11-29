import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { examples } from "../src/directory.ts";

const author = "10000000-0000-4000-8000-000000000001",
  other = "10000000-0000-4000-8000-000000000002",
  admin = "10000000-0000-4000-8000-000000000003";
const id = "20000000-0000-4000-8000-000000000001",
  id2 = "20000000-0000-4000-8000-000000000002";
test("local PostgreSQL: private reports, evidence isolation and atomic verification gates", async (t) => {
  const db = new PGlite();
  t.after(async () => db.close());
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
 create table auth.users(id uuid primary key);
 create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
 create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
 grant usage on schema auth,storage to anon,authenticated;
 create table storage.buckets(id text primary key,name text not null,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id), name text not null, unique(bucket_id,name));
 alter table storage.objects enable row level security; grant select,insert,update,delete on storage.objects to authenticated;
 `);
  await db.query("insert into auth.users values ($1),($2),($3)", [
    author,
    other,
    admin,
  ]);
  await db.exec(readFileSync("supabase/schema.sql", "utf8"));
  await db.exec(readFileSync("supabase/community.sql", "utf8"));
  await db.exec(readFileSync("supabase/contributor_rankings.sql", "utf8"));
  await db.exec(readFileSync("supabase/places.sql", "utf8"));
  async function asUser(user: string | null, owner = false) {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify(
        user ? { sub: user, app_metadata: { journal_admin: owner } } : {},
      ),
    ]);
    await db.exec(user ? "set role authenticated" : "set role anon");
  }
  const row = async (pid = id) =>
    (
      await db.query<{ status: string }>(
        "select status from public.community_submissions where id=$1",
        [pid],
      )
    ).rows[0];
  const insert = async (pid: string, uid: string) =>
    db.query(
      "insert into public.community_submissions(id,submitter_id,entry,consent) values ($1,$2,$3,$4)",
      [pid, uid, JSON.stringify(examples[0]), true],
    );
  const file = async (pid: string, num: number, uid = author) =>
    db.query("insert into storage.objects(bucket_id,name) values ($1,$2)", [
      "submission-evidence",
      `${uid}/${pid}/evidence-${num}`,
    ]);
  const review = (
    pid: string,
    action: string,
    note: string,
    kind: string | null = null,
  ) =>
    db.query("select public.review_community_submission($1,$2,$3,$4)", [
      pid,
      action,
      note,
      kind,
    ]);
  const publish = (pid: string) =>
    db.query("select public.publish_community_submission($1,$2,$3)", [
      pid,
      "Redacted headline",
      "A factual, redacted public account.",
    ]);
  await asUser(author);
  await assert.rejects(insert(id,author));
  await db.query('insert into public.contributor_profiles(user_id,display_name) values ($1,$2)',[author,'Pampanga Foodie']);
  const profile=(await db.query<{public_id:string}>('select public_id from public.contributor_profiles where user_id=$1',[author])).rows[0];
  assert.notEqual(profile.public_id,author);
  await assert.rejects(db.query('insert into public.contributor_profiles(user_id,display_name) values ($1,$2)',[other,'Impersonator']));
  await insert(id, author);
  assert.equal((await row()).status, "submitted");
  await assert.rejects(insert(id2, other));
  await assert.rejects(
    review(id, "verify", "Fake verification attempt", "independent_revisit"),
  );
  await assert.rejects(publish(id));
  await db.query(
    "update public.community_submissions set status='verified' where id=$1",
    [id],
  );
  assert.equal((await row()).status, "submitted");
  await asUser(other);
  assert.equal((await db.query('select * from public.contributor_profiles')).rows.length,0);
  await assert.rejects(db.query('insert into public.contributor_profiles(user_id,display_name) values ($1,$2)',[other,'pampanga foodie']));
  assert.equal(await row(), undefined);
  await assert.rejects(file(id, 1));
  await assert.rejects(
    db.query("select public.resubmit_community_submission($1)", [id]),
  );
  await asUser(null);
  await assert.rejects(db.query('select * from public.contributor_profiles'));
  await assert.rejects(db.query("select * from public.community_submissions"));
  assert.equal(
    (await db.query("select * from public.journal_entries")).rows.length,
    0,
  );
  await asUser(admin, true);
  await assert.rejects(
    review(id, "accept_evidence", "No supporting file yet, cannot approve"),
  );
  await assert.rejects(
    review(
      id,
      "verify",
      "Independent verification attempted early",
      "independent_revisit",
    ),
  );
  await asUser(author);
  await file(id, 1);
  await assert.rejects(file(id, 6));
  await asUser(other);
  assert.equal(
    (await db.query("select * from storage.objects")).rows.length,
    0,
  );
  await asUser(admin, true);
  assert.equal(
    (await db.query("select * from storage.objects")).rows.length,
    1,
  );
  await review(id, "accept_evidence", "Original evidence reviewed with care");
  assert.equal((await row()).status, "evidence_reviewed");
  await assert.rejects(publish(id));
  await review(
    id,
    "verify",
    "Independent second visit confirmed the specific reported issue",
    "independent_revisit",
  );
  assert.equal((await row()).status, "verified");
  await publish(id);
  assert.equal((await row()).status, "published");
  await assert.rejects(publish(id));
  await asUser(null);
  const journal = (
    await db.query<Record<string, unknown>>(
      "select * from public.journal_entries",
    )
  ).rows;
  assert.equal(journal.length, 1);
  assert.equal(journal[0].origin, "community");
  assert.equal(journal[0].title, "Redacted headline");
  assert.equal(journal[0].verification_method, "independent_revisit");
  assert.equal(journal[0].source_url, "");
  assert.equal(journal[0].contributor_name,'Pampanga Foodie');
  assert.equal(journal[0].contributor_id,profile.public_id);
  assert.ok(journal[0].place_id);
  const places=(await db.query('select * from public.places')).rows;
  assert.equal(places.length,20); // 19 neutral directory seed rows + one published fictional test branch.
  const food=(await db.query<{average_score:string}>('select average_score from public.place_food_summary where place_id=$1',[journal[0].place_id])).rows;
  assert.equal(food.length,2);
  const criteria=(await db.query('select * from public.place_criterion_summary where place_id=$1',[journal[0].place_id])).rows;
  assert.equal(criteria.length,4);
  const summary=(await db.query<{overall_average:string;criteria_average:string}>('select overall_average,criteria_average from public.place_rating_summary where place_id=$1',[journal[0].place_id])).rows[0];
  assert.equal(Number(summary.overall_average),2);
  assert.equal(Number(summary.criteria_average),2.5);
  assert.notEqual(journal[0].contributor_id,author);
  assert.equal("submitter_id" in journal[0], false);
  await asUser(author);
  await assert.rejects(
    db.query("select public.follow_up_community_submission($1,$2,$3)", [
      id,
      "withdraw",
      "Unauthorized attempt to withdraw",
    ]),
  );
  await asUser(admin, true);
  await db.query("select public.follow_up_community_submission($1,$2,$3)", [
    id,
    "improved",
    "A follow-up visit confirmed an improvement.",
  ]);
  assert.equal(
    (
      await db.query<{ resolved: boolean }>(
        "select resolved from public.journal_entries where id=$1",
        [id],
      )
    ).rows[0].resolved,
    true,
  );
  await db.query("select public.follow_up_community_submission($1,$2,$3)", [
    id,
    "withdraw",
    "New evidence requires withdrawal of the report.",
  ]);
  assert.equal((await row()).status, "withdrawn");
  await asUser(null);
  assert.equal(
    (await db.query("select * from public.journal_entries")).rows.length,
    0,
  );
  assert.equal((await db.query('select * from public.places')).rows.length,19);
  assert.equal((await db.query('select * from public.place_foods')).rows.length,0);
  await asUser(author);
  await insert(id2, author);
  await file(id2, 1);
  await asUser(admin, true);
  await review(id2, "request_evidence", "Please attach the clearer receipt.");
  await asUser(author);
  await assert.rejects(
    db.query("select public.resubmit_community_submission($1)", [id2]),
  );
  await file(id2, 2);
  await db.query("select public.resubmit_community_submission($1)", [id2]);
  assert.equal((await row(id2)).status, "submitted");
});
