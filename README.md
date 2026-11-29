# B-Luck-Listed

Lucky Llemos's Philippine-first journal of restaurant and place experiences that missed the mark, with moderated community submissions. The absence of an entry means **no negative experience recorded**, never proof that a location is good, safe, or reviewed. All ratings relate to a dated visit, not the entire company.

## Stack and why

- React 19 + TypeScript + Vite: fast, small, maintainable frontend, responsive on mobile.
- Supabase Postgres + Auth: durable journal records, owner-only publishing, public read access to published notes via row-level security.
- Vercel-compatible static build, no server secrets in the frontend. GitHub is the source of truth.
- Official source links and verified branch seed data first; a future licensed location provider can populate more branches without confusing locations and reviews.

## Run the journal

```sh
npm ci
npm run dev
npm test
npm run build
```

Without a valid Supabase URL and publishable/anon key, the normal build is **read-only/unconfigured**: no simulated owner permissions, submission, storage or publishing. For a private fictional demonstration only, run `npm run demo` or `npm run build:demo`. Demo mode explicitly uses fictional sample entries and browser-local storage; it refuses live credentials. The real-chain directory is neutral and has no invented reviews. Never deploy a demo build to a public audience or treat it as a secure admin or shared database.

## Go live with a private admin and community accounts

1. Create a dedicated **personal** Supabase project (never a work project). For a fresh project, run `supabase/schema.sql`, then `supabase/community.sql`, then `supabase/contributor_rankings.sql`, then `supabase/places.sql`, once each in its SQL editor. Apply only missing scripts to an existing project. None of these scripts should be applied to an unrelated project.
2. In Supabase Auth, create the owner's email/password user; enable email signup with email confirmation for contributors and configure the allowed site URL and redirect URLs. As a project administrator, set only the owner's trusted **app metadata** `journal_admin: true`, using a trusted admin API or SQL as a project administrator. Normal user metadata does not grant admin access. Do not put a service-role key in the browser.
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the dedicated project's URL and publishable key. Add these same variables to preview/production hosting and rebuild. Demo entries never sync automatically.
4. Test anonymous reads (published only), contributor isolation, evidence upload and signed links, owner moderation, draft privacy, sign-out, and publishing before enabling real public access. The included PGlite integration test runs the actual SQL with mocked Supabase auth/storage tables, checking RLS and approval gates locally; it does not replace hosted Storage/Auth acceptance testing.
5. Deploy the `dist` build on Vercel or another static host. Use the same Git repository for automated builds.

## Data and editorial rules

One entry = one actual visit, with brand, specific branch, city, optional address/source, visit date, overall rating, category-specific dimensions, expenses and optional wait time. Restaurants/cafes support repeatable item ratings/prices/notes. Only an overall score of **1–3/5** or at least one dish rated **1–2/5** qualifies for public publication. Positive visits remain private drafts. An improved follow-up retains history but is excluded from the active negative statistics. Branch averages include counts; they are not representative quality scores.

Use first-hand descriptions, retain receipts privately, avoid identifying individual employees, and update entries when a problem is corrected. Do not publish invented experiences or allegations as fact. An official directory listing is unrelated to review status.

### Community review workflow

- Each contributor chooses a public display name (or pseudonym) before submitting. The private account mapping remains owner/contributor-only; approved published reviews carry a separately generated public contributor ID and name. Leaderboards use only published, independently verified community contributions. Withdrawn entries are not counted; improved reports retain contribution credit without affecting worst-rated place or dish rankings.
- The Discover page highlights lowest average overall branch ratings (3 or below), lowest average dish ratings by branch (2 or below), and top contributors by published review count. Sample sizes and the selected-report nature of the data are disclosed.
- `places` stores stable branch identities; `place_foods` references one branch; `journal_entries.place_id` links each published visit to the branch. `review_food_ratings` links each visit to the individual dishes, averaging duplicate line items within a visit. Publication and withdrawal synchronize the relational records in the same database transaction. Analytics views (`place_rating_summary`, `place_criterion_summary`, `place_food_summary`) exclude improved/draft/withdrawn visits and use invoker security. Opening a branch shows its overall visit average, a separate equal-weight criteria average, per-criterion stars, all rated food and the attributed reviews. Neutral directory records have no scores until reviewed.

- A signed-in contributor submits a firsthand experience, branch, scores, and consent. Requests and raw evidence remain private to that contributor and the owner. Up to five private evidence files (JPEG, PNG, WebP, PDF; 5 MB each) can be attached. Browser-only demo evidence stores filename metadata, not actual files.
- The moderator must review supporting evidence; the request can be rejected or returned for more evidence. A returned request requires an additional attachment before resubmitting.
- After evidence review, record an independent revisit or independent corroboration and a verification summary. A receipt alone does not verify quality. A separate editorial action publishes a redacted title/account; private proof, contact details and original dish notes never become public automatically.
- The blue **Verified experience** badge describes that specific reported experience and verification method, not the establishment's general quality. A verified improvement retains history; withdrawal removes the public entry while retaining the private record.
- RLS separates owners/contributors; status and publishing are restricted to the trusted owner. The private storage bucket uses per-user, per-submission, append-only evidence paths. Signed links expire after one minute. Publication is atomic in the database.

## Research and branch sources (2026-11-29)

- [Beli](https://apps.apple.com/ph/app/beli/id1478375386): ranked restaurants, lists, maps, notes and dishes.
- [Tabled](https://apps.apple.com/ph/app/tabled-restaurant-diary/id6775559838): Philippine food diary with dish scores, visits, and ratings.
- [Foodie Fun](https://github.com/build-week-foodie-fun/FE): open-source restaurant experience journal, item rating, wait time, price and search filters.
- [Lahap](https://juw12.github.io/p/lahap/): MIT-licensed diary with dish, place, date, cost and history.
- [KFC Philippines](https://www.kfc.com.ph/stores), [McDelivery](https://www.mcdelivery.com.ph/), [Jollibee store directory guidance](https://help.jollibee.com.ph/hc/en-ph/articles/12480264281999-Where-can-I-see-a-list-of-Jollibee-stores), [Wendy's Pampanga branches](https://wendys.com.ph/tools/locations/regions/pampanga).
- [Google Places policy](https://developers.google.com/maps/documentation/places/web-service/policies): future lookup must observe caching, attribution and billing limits. [Public Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/): no autocomplete or bulk listings against the public server. No scraping or unauthorized third-party ratings imported.

The initial directory seed is deliberately scoped to 19 sourced Pampanga branches across four chains, not a comprehensive Philippine branch database. McDonald's references include the city business masterlist and Capital Town developer's annual report; Jollibee's branch pages were indexed but may temporarily show maintenance. The four chain cards link to official branch/menu resources; if a branch isn't indexed, add it in the editor using its official reference. Confirm current availability with the operator before visiting.

## Next steps

- Dedicated personal Supabase provisioning, owner configuration, and real hosted acceptance tests.
- Expand location dataset through official or licensed sources, using stable branch IDs and last-verified dates; optional location-specific menu catalog.
- Hosted photo/receipt upload acceptance, privacy/retention policy, contributor support, abuse reporting and establishment response process before public launch.
- Revisit timeline, brand/branch comparisons, and source freshness checks.
