# B-Luck-Listed

Lucky Llemos's personal, Philippine-first journal of restaurant and place experiences that missed the mark. The absence of an entry means **no negative experience recorded**, never proof that a location is good, safe, or reviewed. All ratings relate to a dated visit, not the entire company.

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

Without environment variables the program runs explicitly in **demo mode**: fictional sample entries and browser-local storage. The real-chain directory is neutral and has no invented reviews. Do not treat demo mode as a secure admin or a shared public database.

## Go live with a private admin

1. Create a dedicated personal Supabase project (not a work project). Run `supabase/schema.sql` in its SQL editor. It is an initial schema, not a destructive migration.
2. In Supabase Auth, create the owner's email/password user; disable public signups. As a project administrator, set only that user's trusted **app metadata** `journal_admin: true`, using the admin dashboard or trusted admin API. Do not put a service-role key in the browser or grant the flag via user metadata.
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the dedicated project's URL and publishable key. Add these same variables to preview/production hosting and rebuild. Demo entries never sync automatically.
4. Test anonymous reads (published only), non-owner writes (denied), owner writes, draft privacy, sign-out, and publishing before enabling real public access.
5. Deploy the `dist` build on Vercel or another static host. Use the same Git repository for automated builds.

## Data and editorial rules

One entry = one actual visit, with brand, specific branch, city, optional address/source, visit date, overall rating, category-specific dimensions, expenses and optional wait time. Restaurants/cafes support repeatable item ratings/prices/notes. Only an overall score of **1–3/5** or at least one dish rated **1–2/5** qualifies for public publication. Positive visits remain private drafts. An improved follow-up retains history but is excluded from the active negative statistics. Branch averages include counts; they are not representative quality scores.

Use first-hand descriptions, retain receipts privately, avoid identifying individual employees, and update entries when a problem is corrected. Do not publish invented experiences or allegations as fact. An official directory listing is unrelated to review status.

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
- Private photo/receipt upload with reviewed storage policies; public redacted images and correction/contact workflow.
- Revisit timeline, brand/branch comparisons, and source freshness checks.
