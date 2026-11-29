import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Session } from "@supabase/supabase-js";
import {
  activeEntries,
  average,
  branchKey,
  categories,
  dimensions,
  fmtScore,
  formatDate,
  groups,
  isNegative,
  manilaDate,
  newEntry,
  pesos,
  publicEntries,
  safeUrl,
  stats,
  validate,
  type Category,
  type Entry,
} from "./domain.ts";
import {
  brands,
  branches,
  checked,
  type DirectoryBranch,
} from "./directory.ts";
import {
  client,
  demo,
  loadEntries,
  loadPlaces,
  localEntries,
  removeEntry,
  resetDemo,
  saveEntry,
} from "./backend.ts";
import {
  CommunityDesk,
  ModerationDesk,
  VerifiedBadge,
  isOwner,
} from "./community-ui.tsx";
import {
  methodLabels,
  validateSubmission,
  validateEvidence,
} from "./community.ts";
import "./style.css";
import "./community.css";
import "./rankings.css";
import {Byline,RankingBoards} from './rankings-ui.tsx';
import {contributorName,placeHref,placeSummary} from './rankings.ts';

type Page =
  | "journal"
  | "directory"
  | "stats"
  | "rankings"
  | "place"
  | "community"
  | "moderation"
  | "admin";
const getPlaceKey=()=>{try{return location.hash.startsWith('#place/')?decodeURIComponent(location.hash.slice(7)):''}catch{return ''}};
const pageFromHash = (): Page => getPlaceKey()?'place':
  [
    "journal",
    "directory",
    "stats",
    "rankings",
    "community",
    "moderation",
    "admin",
  ].includes(location.hash.slice(1))
    ? (location.hash.slice(1) as Page)
    : "journal";
const nav = [
  ["journal", "Discover"],
  ["rankings", "Rankings"],
  ["directory", "Place directory"],
  ["stats", "Statistics"],
  ["community", "Contribute"],
  ["moderation", "Review queue"],
  ["admin", "Admin"],
] as const;
const icons: Record<Category, string> = {
  Restaurant: "♨",
  Cafe: "☕",
  Hotel: "⌂",
  Attraction: "✺",
  Shop: "◇",
  Other: "◉",
};
function Stars({ n, onChange }: { n: number; onChange?: (v: number) => void }) {
  return (
    <span className="stars" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((v) =>
        onChange ? (
          <button
            key={v}
            type="button"
            className={v <= n ? "filled" : ""}
            aria-label={`Rate ${v} stars`}
            aria-pressed={v === n}
            onClick={() => onChange(v)}
          >
            ★
          </button>
        ) : (
          <span key={v} className={v <= n ? "filled" : ""}>
            ★
          </span>
        ),
      )}
    </span>
  );
}
function PlaceMark({ category }: { category: Category }) {
  return (
    <span className={"place-mark " + category.toLowerCase()} aria-hidden="true">
      {icons[category]}
    </span>
  );
}
function Link({ url, children }: { url: string; children: React.ReactNode }) {
  const href = safeUrl(url);
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ) : null;
}
function Empty({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">✳</div>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
function Card({ entry: e, onOpen }: { entry: Entry; onOpen: () => void }) {
  return (
    <article className="entry-card">
      <div className="entry-top">
        <PlaceMark category={e.category} />
        <div className="entry-place">
          <span className="eyebrow">{e.category}</span>
          <h3><a className="place-link" href={placeHref(e)}>{e.brand}</a></h3>
          <span>
            {e.branch} · {e.city}
          </span>
        </div>
        <span className={"score-badge " + (e.resolved ? "resolved" : "")}>
          {e.resolved ? "Updated" : `${e.overall}.0`}
          <small>{e.resolved ? "" : " / 5"}</small>
        </span>
      </div>
      <div className="entry-body">
        <div className="entry-date">
          {formatDate(e.visit_date)} {demo && <span>· DEMO</span>}
        </div>
        <VerifiedBadge entry={e} />
        <Byline entry={e}/>
        <h4>{e.title}</h4>
        <p>{e.note}</p>
        <div className="entry-metrics">
          <span>
            <small>Wait</small>
            {e.wait_minutes === null ? "—" : `${e.wait_minutes} min`}
          </span>
          <span>
            <small>Spent</small>
            {pesos(e.spent)}
          </span>
          <span>
            <small>Dish ratings</small>
            {e.dishes.length || "—"}
          </span>
        </div>
      </div>
      <button className="text-button" onClick={onOpen}>
        Read field note <span>↗</span>
      </button>
    </article>
  );
}
function Detail({ entry: e, onClose }: { entry: Entry; onClose: () => void }) {
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={e.title}
        className="modal"
        onClick={(ev) => ev.stopPropagation()}
      >
        <div className="detail-heading">
          <PlaceMark category={e.category} />
          <button
            className="icon-button"
            onClick={onClose}
            autoFocus
            aria-label="Close field note"
          >
            ×
          </button>
        </div>
        <span className="eyebrow">
          {e.category} · {formatDate(e.visit_date)} {demo ? "· Demo" : ""}
        </span>
        <h2>{e.title}</h2>
        <VerifiedBadge entry={e} />
        <Byline entry={e}/>
        <p className="muted">
          {e.brand} — {e.branch}, {e.city}
        </p>
        <div className="detail-overall">
          <strong>{e.overall}.0</strong>
          <div>
            <Stars n={e.overall} />
            <p>
              {e.origin === "community"
                ? "Contributor’s visit rating"
                : "Personal visit rating"}
            </p>
          </div>
        </div>
        <div className="score-grid">
          {Object.entries(e.scores).map(([label, n]) => (
            <div key={label}>
              <span>{label}</span>
              <Stars n={n} />
            </div>
          ))}
        </div>
        <h3>What happened</h3>
        <p className="note-text">{e.note}</p>
        {e.origin === "community" && e.verified_at && e.verification_method && (
          <div className="notice verification-notice">
            <strong>✓ Independent verification</strong>
            <p>
              {methodLabels[e.verification_method]} ·{" "}
              {formatDate(e.verified_at)}
            </p>
            <p>{e.verification_summary}</p>
            <small>
              This check applies to the specific submitted experience, not all
              visits or the establishment as a whole.
            </small>
          </div>
        )}
        {e.dishes.length > 0 && (
          <>
            <h3>Dish-by-dish</h3>
            <div className="dish-list">
              {e.dishes.map((d, i) => (
                <div key={i}>
                  <strong>{d.name}</strong>
                  <Stars n={d.rating} />
                  <span>{pesos(d.price)}</span>
                  {d.note && <p>{d.note}</p>}
                </div>
              ))}
            </div>
          </>
        )}
        <div className="entry-metrics">
          <span>
            <small>Wait</small>
            {e.wait_minutes === null ? "—" : `${e.wait_minutes} min`}
          </span>
          <span>
            <small>Spent</small>
            {pesos(e.spent)}
          </span>
        </div>
        {e.resolved && (
          <div className="notice good">
            <strong>Follow-up / improved</strong>
            <p>{e.update_note}</p>
          </div>
        )}
        {e.address && <p className="muted">Location: {e.address}</p>}
        {e.source_url && (
          <p>
            <Link url={e.source_url}>Official place reference</Link>
          </p>
        )}
        <p className="fine-print">
          This is a dated, first-hand personal opinion, not a claim about every
          visit or branch.
        </p>
      </section>
    </div>
  );
}
function Metric({
  label,
  value,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  sub: string;
}) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{sub}</small>
    </div>
  );
}
function Journal({
  entries,
  open,
  go,
}: {
  entries: Entry[];
  open: (e: Entry) => void;
  go: (p: Page) => void;
}) {
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState("All"),
    [sort, setSort] = useState("low"),
    [includeResolved, setIncludeResolved] = useState(false);
  const s = stats(entries);
  const selected = publicEntries(entries)
    .filter(
      (e) =>
        (includeResolved || !e.resolved) &&
        (category === "All" || e.category === category) &&
        [
          e.brand,
          e.branch,
          e.city,
          e.title,
          e.note,
          contributorName(e),
          ...e.dishes.map((d) => d.name),
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "low"
        ? a.overall - b.overall
        : b.visit_date.localeCompare(a.visit_date),
    );
  return (
    <>
      <section className="hero ranking-hero">
        <div className="hero-copy">
          <div className="kicker">
            <span className="red-dot" /> THE COMMUNITY FIELD JOURNAL
          </div>
          <h1>
            The places and food
            <br />
            <em>that missed the mark.</em>
          </h1>
          <p>
            Discover the lowest-rated branches and dishes, backed by firsthand reports. Meet the contributors behind each verified review.
          </p>
          <div className="hero-actions">
            <button className="button primary" onClick={()=>go('rankings')}>Explore rankings</button>
            <button
              className="button secondary"
              onClick={() => go("directory")}
            >
              Explore places
            </button>
            <button
              className="button secondary"
              onClick={() => go("community")}
            >
              Share your experience
            </button>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="stamp">
            <span>THE COMMUNITY'S FIELD NOTES</span>
            <strong>
              NOT
              <br />
              QUITE.
            </strong>
            <span>COMMUNITY • INDEPENDENT</span>
          </div>
          <div className="paper-note">
            <span className="hand-line">✦</span>
            <p>Good experiences don't need a page here.</p>
            <small>— Lucky Llemos</small>
          </div>
          <span className="hero-caption">EST. 2026 / PHILIPPINES</span>
        </div>
      </section>
      <RankingBoards entries={entries} compact onFull={()=>go('rankings')} onContribute={()=>go('community')}/>
      <div className="strip">
        <span>THE JOURNAL IN NUMBERS</span>
        <span>Only published, unresolved negative experiences</span>
      </div>
      <section className="metrics">
        <Metric
          label="Field notes"
          value={s.entries}
          sub="Published experiences"
        />
        <Metric
          label="Places flagged"
          value={s.branches}
          sub="Distinct branches"
        />
        <Metric
          label="Average rating"
          value={fmtScore(s.avg)}
          sub="Out of five stars"
        />
        <Metric
          label="Dishes rated"
          value={s.dishes}
          sub={`${s.lows} rated 1–2 stars`}
        />
      </section>
      <section id="entries" className="section">
        <div className="section-title">
          <div>
            <span className="eyebrow">THE RECORD</span>
            <h2>
              Published reviews
              <span className="red-dot" />
            </h2>
            <p>Attributed to their original contributors; independently checked before publishing community reports.</p>
          </div>
          <span className="count">
            {selected.length} {selected.length === 1 ? "entry" : "entries"}
          </span>
        </div>
        <div className="filterbar">
          <label className="search">
            <span>⌕</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search place, dish or contributor"
              aria-label="Search field notes"
            />
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter category"
          >
            <option>All</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort entries"
          >
            <option value="recent">Most recent</option>
                <option value="low">Lowest rated</option>
          </select>
          <label className="check">
            <input
              type="checkbox"
              checked={includeResolved}
              onChange={(e) => setIncludeResolved(e.target.checked)}
            />{" "}
            Include improved
          </label>
        </div>
        {selected.length ? (
          <div className="cards">
            {selected.map((e) => (
              <Card key={e.id} entry={e} onOpen={() => open(e)} />
            ))}
          </div>
        ) : (
          <Empty title="Nothing to report here">
            There are no matching negative notes. This may also mean a place has
            not been visited.
          </Empty>
        )}
      </section>
    </>
  );
}
function Directory({
  entries,
  catalog,
  log,
}: {
  entries: Entry[];
  catalog: DirectoryBranch[];
  log: (b: DirectoryBranch) => void;
}) {
  const [query, setQuery] = useState(""),
    [brand, setBrand] = useState("All");
  const shown = catalog.filter(
    (b) =>
      (brand === "All" || b.brand === brand) &&
      [b.brand, b.branch, b.city, b.address]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const published = activeEntries(entries);
  return (
    <section className="page-section">
      <span className="eyebrow">THE REFERENCE DESK</span>
      <h1>
        Place directory
        <span className="red-dot" />
      </h1>
      <p className="lead">
        Discover official branch directories. Listings are neutral reference
        data, not endorsements or reviews. Only branches with a recorded
        experience receive scores.
      </p>
      <div className="brand-grid">
        {brands.map((b) => (
          <article key={b.name} className="brand-card">
            <span className="brand-mark" style={{ background: b.color }}>
              {b.initials}
            </span>
            <h3>{b.name}</h3>
            <p>{b.description}</p>
            <div className="brand-links">
              <Link url={b.source}>Official branches</Link>
              <Link url={b.menu}>Menu</Link>
            </div>
            <button
              className="button secondary"
              onClick={() => setBrand(b.name)}
            >
              Show known branches
            </button>
          </article>
        ))}
      </div>
      <div className="section-title">
        <div>
          <h2>Place & branch directory</h2>
          <p>
            Official Pampanga seed locations, checked {formatDate(checked)}, plus places with published reviews. Not a complete national inventory.
          </p>
        </div>
        <span className="count">{shown.length} branches</span>
      </div>
      <div className="filterbar">
        <label className="search">
          <span>⌕</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search branch or city"
            aria-label="Search branch directory"
          />
        </label>
        <select
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          aria-label="Filter brand"
        >
          <option>All</option>
          {[...new Set(catalog.map(b=>b.brand))].sort().map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      {shown.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Brand & branch</th>
                <th>Location</th>
                <th>Journal status</th>
                <th>Source</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((b) => {
                const visits = published.filter(
                  (e) => branchKey(e) === branchKey(b),
                );
                return (
                  <tr key={branchKey(b)}>
                    <td>
                      <strong><a className="place-link" href={placeHref(b)}>{b.brand}</a></strong>
                      <br />
                      {b.branch}
                    </td>
                    <td>
                      {b.city}
                      <small>{b.address}</small>
                    </td>
                    <td>
                      <span
                        className={
                          visits.length ? "pill negative" : "pill neutral"
                        }
                      >
                        {visits.length
                          ? `${visits.length} note${visits.length > 1 ? "s" : ""} · ${fmtScore(average(visits.map((e) => e.overall)))}/5`
                          : "No negative entry"}
                      </span>
                      {visits.some(
                        (e) => e.origin === "community" && e.verified_at,
                      ) && (
                        <small className="verified-text">
                          ✓ Independently verified experience
                        </small>
                      )}
                    </td>
                    <td>
                      {b.source_url?<Link url={b.source_url}>Official listing</Link>:'Journal reference'}
                    </td>
                    <td>
                      <a className="text-button place-link" href={placeHref(b)}>View place ratings</a><br/>
                      <button className="text-button" onClick={() => log(b)}>
                        Submit experience
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="No locally indexed branches">
          Use the brand's official locator above, then enter a branch manually
          in the community submission form.
        </Empty>
      )}
    </section>
  );
}
function AverageStars({value}:{value:number|null}) {return <span className="average-stars" role="img" aria-label={value===null?'Not rated':`${fmtScore(value)} out of 5 stars`}><span aria-hidden="true">★★★★★</span>{value!==null&&<span className="stars-fill" aria-hidden="true" style={{width:`${Math.min(100,Math.max(0,value/5*100))}%`}}>★★★★★</span>}</span>}
function PlaceDetail({place,entries,onReview,onSubmit,onBack}:{place:DirectoryBranch;entries:Entry[];onReview:(e:Entry)=>void;onSubmit:()=>void;onBack:()=>void}){
 const s=placeSummary(entries.filter(e=>place.id&&e.place_id===place.id||branchKey(e)===branchKey(place))),category=place.category??s.all[0]?.category??'Restaurant';
 const labels=[...new Set([...dimensions[category],...s.criteria.map(c=>c.name)])];
 return <section className="page-section place-detail"><button className="text-button" onClick={onBack}>Back to place directory</button><div className="section-title place-title"><div><span className="eyebrow">BRANCH PROFILE · {category.toUpperCase()}</span><h1>{place.brand}<span className="red-dot"/></h1><h2>{place.branch}</h2><p className="lead">{place.city}{place.address?` · ${place.address}`:''}</p>{place.source_url&&<Link url={place.source_url}>Official place reference</Link>}</div><button className="button primary" onClick={onSubmit}>Contribute an experience</button></div>
 <div className="place-overview"><article className="panel place-score-panel"><span className="eyebrow">OVERALL VISIT RATING</span><div className="place-big-score">{fmtScore(s.overall)}<small>/5</small></div><AverageStars value={s.overall}/><p>{s.active.length?`Based on ${s.active.length} published unresolved ${s.active.length===1?'visit':'visits'}.`:'No negative experience has been recorded.'}</p><p className="muted">Not a rating of every customer or every visit.</p></article><article className="panel place-criteria-panel"><div className="section-title compact"><div><h3>Rating criteria</h3><p>Average stars per criterion, across recorded visits.</p></div><div className="criteria-total"><strong>{fmtScore(s.criteriaAverage)} / 5</strong><small>Criteria average</small></div></div><ul className="criterion-list">{labels.map(name=>{const c=s.criteria.find(x=>x.name===name);return <li key={name}><strong>{name}</strong><AverageStars value={c?.avg??null}/><span className="criteria-value">{c?`${fmtScore(c.avg)}/5`:'Not rated'}<small>{c?`${c.count} ${c.count===1?'visit':'visits'}`:''}</small></span></li>})}</ul></article></div>
 {['Restaurant','Cafe'].includes(category)||s.food.length>0?<section className="section"><div className="section-title"><div><span className="eyebrow">FOOD AT THIS BRANCH</span><h2>Food ratings</h2><p>Lowest-rated dishes first. Each rating belongs to a menu item at this branch, not the entire chain.</p></div><span className="count">{s.food.length} rated dishes</span></div>{s.food.length?<div className="table-wrap"><table><thead><tr><th>Food item</th><th>Average stars</th><th>Recorded visits</th></tr></thead><tbody>{s.food.map(f=><tr key={f.name}><td><strong>{f.name}</strong>{f.avg<=2&&<small className="verified-text" style={{color:'#a43c2e'}}>Low-rated dish</small>}</td><td><AverageStars value={f.avg}/> <strong>{fmtScore(f.avg)}/5</strong></td><td>{f.count}</td></tr>)}</tbody></table></div>:<Empty title="No food ratings yet">Only dishes documented in published visits are listed here.</Empty>}</section>:null}
 <section className="section"><div className="section-title"><div><span className="eyebrow">FIRSTHAND EXPERIENCES</span><h2>Published reviews</h2><p>{s.all.length} published · {s.improved} improved follow-ups. Improved visits are excluded from the current score.</p></div></div>{s.all.length?<div className="cards">{[...s.all].sort((a,b)=>Number(a.resolved)-Number(b.resolved)||a.overall-b.overall).map(e=><Card key={e.id} entry={e} onOpen={()=>onReview(e)}/>)}</div>:<Empty title="No published reviews for this branch">There is insufficient information to determine how this branch performs.</Empty>}</section></section>
}
function Statistics({ entries }: { entries: Entry[] }) {
  const s = stats(entries),
    active = activeEntries(entries),
    g = groups(entries);
  const dist = [1, 2, 3, 4, 5].map((n) => ({
    n,
    count: active.filter((e) => e.overall === n).length,
  }));
  return (
    <section className="page-section">
      <span className="eyebrow">THE BIG PICTURE</span>
      <h1>
        By the numbers
        <span className="red-dot" />
      </h1>
      <p className="lead">
        A snapshot of recorded negative experiences — not representative of
        all customers or all branches.
      </p>
      <div className="metrics">
        <Metric
          label="Active notes"
          value={s.entries}
          sub="Published and unresolved"
        />
        <Metric
          label="Unique branches"
          value={s.branches}
          sub={`${s.cities} cities`}
        />
        <Metric
          label="Avg. visit score"
          value={fmtScore(s.avg)}
          sub="Equal weight per visit"
        />
        <Metric label="Improved" value={s.resolved} sub="Follow-up recorded" />
      </div>
      <div className="chart-grid">
        <article className="panel">
          <h3>Visit score distribution</h3>
          <p>All active notes, by overall stars</p>
          {dist.map((d) => (
            <div className="bar-row" key={d.n}>
              <span>{d.n} ★</span>
              <div className="bar-track">
                <div
                  style={{
                    width: `${active.length ? (d.count / active.length) * 100 : 0}%`,
                  }}
                />
              </div>
              <strong>{d.count}</strong>
            </div>
          ))}
        </article>
        <article className="panel">
          <h3>Categories with notes</h3>
          <p>Number of recorded experiences</p>
          {categories.map((c) => {
            const count = active.filter((e) => e.category === c).length;
            return (
              <div className="bar-row" key={c}>
                <span>{c}</span>
                <div className="bar-track">
                  <div
                    style={{
                      width: `${active.length ? (count / active.length) * 100 : 0}%`,
                    }}
                  />
                </div>
                <strong>{count}</strong>
              </div>
            );
          })}
        </article>
      </div>
      <div className="section-title">
        <div>
          <h2>Branch breakdown</h2>
          <p>
            Scores are calculated only from published negative entries; count
            shown to make sample size clear.
          </p>
        </div>
      </div>
      {g.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Branch</th>
                <th>Notes</th>
                <th>Visit avg.</th>
                <th>Dish avg.</th>
                <th>Last visit</th>
              </tr>
            </thead>
            <tbody>
              {g.map((b) => (
                <tr key={branchKey(b)}>
                  <td>
                    <strong><a href={placeHref(b)} className="place-link">{b.brand}</a></strong>
                    <small>
                      {b.branch} · {b.city}
                    </small>
                  </td>
                  <td>{b.count}</td>
                  <td>{fmtScore(b.avg)} / 5</td>
                  <td>{fmtScore(b.dishAvg)}</td>
                  <td>{formatDate(b.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="Awaiting field notes">
          Statistics will appear after your first published entry.
        </Empty>
      )}
    </section>
  );
}
function Editor({
  entry,
  onSave,
  onCancel,
  community = false,
}: {
  entry: Entry;
  onSave: (e: Entry, files: File[]) => Promise<void>;
  onCancel: () => void;
  community?: boolean;
}) {
  const [e, setE] = useState<Entry>(entry),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [files, setFiles] = useState<File[]>([]),
    [consent, setConsent] = useState(false);
  const field = <K extends keyof Entry>(k: K, v: Entry[K]) =>
    setE((old) => ({ ...old, [k]: v }));
  const text = (
    label: string,
    k: "brand" | "branch" | "city" | "address" | "title" | "source_url",
    placeholder = "",
  ) => (
    <label>
      {label}
      <input
        value={e[k]}
        onChange={(x) => field(k, x.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
  const number = (label: string, k: "wait_minutes" | "spent") => (
    <label>
      {label}
      <input
        type="number"
        min="0"
        step={k === "spent" ? "0.01" : "1"}
        value={e[k] ?? ""}
        onChange={(x) =>
          field(k, x.target.value === "" ? null : Number(x.target.value))
        }
      />
    </label>
  );
  async function submit(status: Entry["status"]) {
    const updated = { ...e, status };
    const problem = community
      ? (validateSubmission(updated, consent) ?? validateEvidence(files))
      : validate(updated);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSave(updated, files);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : typeof err === "object" && err && "message" in err
            ? String(err.message)
            : String(err),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="editor panel">
      <div className="section-title">
        <div>
          <span className="eyebrow">
            {community ? "PRIVATE SUBMISSION" : "FIELD NOTE"}
          </span>
          <h2>
            {community
              ? "Tell us what happened"
              : entry.title
                ? "Edit experience"
                : "Log an experience"}
          </h2>
        </div>
        <button className="button secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          void submit("draft");
        }}
      >
        <h3>Where & when</h3>
        <div className="form-grid">
          <label>
            Category
            <select
              value={e.category}
              onChange={(x) => {
                const category = x.target.value as Category;
                setE((old) => ({
                  ...old,
                  category,
                  scores: Object.fromEntries(
                    dimensions[category].map((k) => [k, old.scores[k] ?? 3]),
                  ),
                  dishes: ["Restaurant", "Cafe"].includes(category)
                    ? old.dishes
                    : [],
                }));
              }}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Known branch (optional)
            <select
              value=""
              onChange={(x) => {
                const b = branches.find((b) => branchKey(b) === x.target.value);
                if (b)
                  setE((old) => ({
                    ...old,
                    ...b,
                    category: "Restaurant",
                    scores: Object.fromEntries(
                      dimensions.Restaurant.map((k) => [k, old.scores[k] ?? 3]),
                    ),
                  }));
              }}
            >
              <option value="">Choose a verified branch</option>
              {branches.map((b) => (
                <option value={branchKey(b)} key={branchKey(b)}>
                  {b.brand} · {b.branch}
                </option>
              ))}
            </select>
          </label>
          {text("Brand / place name", "brand", "e.g. a restaurant")}
          {text("Branch / location name", "branch", "Specific branch or site")}
          {text("City", "city")}
          {text("Address (optional)", "address")}
          <label>
            Visit date
            <input
              type="date"
              max={manilaDate()}
              value={e.visit_date}
              onChange={(x) => field("visit_date", x.target.value)}
            />
          </label>
          {text("Official source URL (optional)", "source_url", "https://...")}
        </div>
        <h3>Rate the experience</h3>
        <div className="overall-input">
          <span>
            Overall visit <strong>{e.overall}/5</strong>
          </span>
          <Stars n={e.overall} onChange={(v) => field("overall", v)} />
        </div>
        <div className="score-grid">
          {dimensions[e.category].map((k) => (
            <div key={k}>
              <span>{k}</span>
              <Stars
                n={e.scores[k] ?? 3}
                onChange={(v) => field("scores", { ...e.scores, [k]: v })}
              />
            </div>
          ))}
        </div>
        <div className="form-grid">
          {number("Wait (minutes, optional)", "wait_minutes")}
          {number("Total paid (PHP, optional)", "spent")}
        </div>
        {["Restaurant", "Cafe"].includes(e.category) && (
          <>
            <div className="section-title compact">
              <div>
                <h3>Dish ratings</h3>
                <p>Rate exactly what you ordered.</p>
              </div>
              <button
                type="button"
                className="button secondary"
                onClick={() =>
                  field("dishes", [
                    ...e.dishes,
                    { name: "", rating: 3, price: null, note: "" },
                  ])
                }
              >
                + Add dish
              </button>
            </div>
            {e.dishes.map((d, i) => (
              <div key={i} className="dish-editor">
                <div className="form-grid">
                  <label>
                    Dish name
                    <input
                      value={d.name}
                      onChange={(x) =>
                        field(
                          "dishes",
                          e.dishes.map((a, j) =>
                            j === i ? { ...a, name: x.target.value } : a,
                          ),
                        )
                      }
                    />
                  </label>
                  <label>
                    Price (PHP)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={d.price ?? ""}
                      onChange={(x) =>
                        field(
                          "dishes",
                          e.dishes.map((a, j) =>
                            j === i
                              ? {
                                  ...a,
                                  price:
                                    x.target.value === ""
                                      ? null
                                      : Number(x.target.value),
                                }
                              : a,
                          ),
                        )
                      }
                    />
                  </label>
                </div>
                <div className="dish-rating">
                  <Stars
                    n={d.rating}
                    onChange={(v) =>
                      field(
                        "dishes",
                        e.dishes.map((a, j) =>
                          j === i ? { ...a, rating: v } : a,
                        ),
                      )
                    }
                  />
                  <button
                    className="danger text-button"
                    type="button"
                    onClick={() =>
                      field(
                        "dishes",
                        e.dishes.filter((_, j) => j !== i),
                      )
                    }
                  >
                    Remove dish
                  </button>
                </div>
                <label>
                  Dish note
                  <textarea
                    rows={2}
                    value={d.note}
                    onChange={(x) =>
                      field(
                        "dishes",
                        e.dishes.map((a, j) =>
                          j === i ? { ...a, note: x.target.value } : a,
                        ),
                      )
                    }
                  />
                </label>
              </div>
            ))}
          </>
        )}
        <h3>Write your field note</h3>
        {text("Headline", "title", "What missed the mark?")}
        <label>
          First-hand account
          <textarea
            rows={5}
            value={e.note}
            placeholder="Describe what happened, what you ordered and what you expected. Avoid identifying individual staff."
            onChange={(x) => field("note", x.target.value)}
          />
        </label>
        {!community && (
          <label className="check">
            <input
              type="checkbox"
              checked={e.resolved}
              onChange={(x) => field("resolved", x.target.checked)}
            />{" "}
            A follow-up visit showed improvement
          </label>
        )}
        {!community && e.resolved && (
          <label>
            Follow-up note
            <textarea
              value={e.update_note}
              onChange={(x) => field("update_note", x.target.value)}
              rows={3}
            />
          </label>
        )}
        {community && (
          <>
            <h3>Supporting evidence</h3>
            <label>
              Photos or receipts (optional now, required for review)
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
              />
            </label>
            <p className="muted">
              Up to five files, 5 MB each. Redact sensitive details.{" "}
              {demo
                ? "Demo stores only file names. Do not upload genuine private evidence."
                : "Your original evidence stays private; only a redacted account can be published."}
            </p>
            <label className="check consent-check">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />{" "}
              I personally experienced this visit, the information is accurate
              to the best of my knowledge, and I consent to the platform
              reviewing my request and publishing a redacted account if
              independently verified.
            </label>
          </>
        )}
        <div className="notice">
          {community ? (
            "Your request stays private until supporting evidence is reviewed, the experience is independently verified, and the moderator approves publication."
          ) : (
            <>
              {isNegative(e)
                ? "Eligible for publication as a negative field note."
                : "This visit is above the negative threshold; keep it as a draft."}{" "}
              Publish only your own accurate experience; remove sensitive
              personal details.
            </>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          {community ? (
            <button
              className="button primary"
              disabled={busy || !consent}
              type="submit"
            >
              {busy ? "Submitting…" : "Send request for review"}
            </button>
          ) : (
            <>
              <button
                disabled={busy}
                className="button secondary"
                type="submit"
              >
                Save draft
              </button>
              <button
                disabled={busy || !isNegative(e)}
                className="button primary"
                type="button"
                onClick={() => void submit("published")}
              >
                Publish field note
              </button>
            </>
          )}
        </div>
      </form>
    </section>
  );
}
function Admin({
  entries,
  session,
  editor,
  setEditor,
  refresh,
  openModeration,
}: {
  entries: Entry[];
  session: Session | null;
  editor: Entry | null;
  setEditor: (e: Entry | null) => void;
  refresh: () => Promise<void>;
  openModeration: () => void;
}) {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [filter, setFilter] = useState("all"),
    [busy, setBusy] = useState(false);
  const owner = demo || session?.user.app_metadata.journal_admin === true;
  async function signIn(ev: React.FormEvent) {
    ev.preventDefault();
    if (!client) return;
    setBusy(true);
    setError("");
    const { error } = await client.auth.signInWithPassword({ email, password });
    setPassword("");
    if (error) setError(error.message);
    setBusy(false);
  }
  async function deletion(e: Entry) {
    if (!confirm(`Delete “${e.title}”? This cannot be undone.`)) return;
    try {
      await removeEntry(e.id);
      await refresh();
    } catch (err) {
      setError(String(err));
    }
  }
  function backup() {
    const a = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(entries, null, 2)], {
        type: "application/json",
      }),
    );
    a.href = url;
    a.download = `b-luck-listed-${manilaDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="page-section">
      <span className="eyebrow">THE WRITER'S ROOM</span>
      <div className="section-title">
        <div>
          <h1>
            Admin desk
            <span className="red-dot" />
          </h1>
          <p className="lead">
            Your private working journal. Draft, rate, revisit and publish when
            ready.
          </p>
        </div>
        {session && (
          <button
            className="button secondary"
            onClick={() => void client?.auth.signOut()}
          >
            Sign out
          </button>
        )}
      </div>
      {!client&&!demo ? <div className="notice">Admin access is disabled until the dedicated personal Supabase project is configured.</div> : !owner ? (
        <div className="panel login">
          <h2>{session ? "Owner access required" : "Owner sign in"}</h2>
          {session ? (
            <p>This account is not authorized to administer the journal.</p>
          ) : (
            <form onSubmit={signIn}>
              <label>
                Email
                <input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </label>
              {error && <p className="error">{error}</p>}
              <button className="button primary" disabled={busy}>
                Sign in
              </button>
            </form>
          )}
        </div>
      ) : (
        <>
          <div className="notice moderation-link">
            <div>
              <strong>Community moderation</strong>
              <p>
                Review submitted experiences, request evidence and verify before
                publishing.
              </p>
            </div>
            <button className="button primary" onClick={openModeration}>
              Open review queue
            </button>
          </div>
          {demo && (
            <div className="notice">
              Demo workspace: changes are saved only in this browser. No login
              or shared database is active. Entries here are not published to
              the internet.
            </div>
          )}
          {editor ? (
            <Editor
              key={editor.id}
              entry={editor}
              onSave={async (e) => {
                await saveEntry(e);
                await refresh();
                setEditor(null);
              }}
              onCancel={() => setEditor(null)}
            />
          ) : (
            <>
              <div className="metrics">
                <Metric
                  label="All visits"
                  value={entries.length}
                  sub="Including private drafts"
                />
                <Metric
                  label="Private drafts"
                  value={entries.filter((e) => e.status === "draft").length}
                  sub="Not visible in journal"
                />
                <Metric
                  label="Published notes"
                  value={publicEntries(entries).length}
                  sub="Including follow-ups"
                />
                <Metric
                  label="Improved"
                  value={entries.filter((e) => e.resolved).length}
                  sub="Follow-up visits"
                />
              </div>
              <div className="section-title">
                <div>
                  <h2>Manage field notes</h2>
                  <p>
                    Write a new visit, update an existing note, or export your
                    records.
                  </p>
                </div>
                <button
                  className="button primary"
                  onClick={() => setEditor(newEntry())}
                >
                  + Log a visit
                </button>
              </div>
              <div className="filterbar">
                <select
                  aria-label="Filter status"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">All notes</option>
                  <option value="draft">Drafts</option>
                  <option value="published">Published</option>
                </select>
                <button className="button secondary" onClick={backup}>
                  Export JSON
                </button>
                {demo && (
                  <button
                    className="button secondary"
                    onClick={() => {
                      if (
                        confirm(
                          "Reset all demo journal entries, community requests and evidence metadata to the fictional starting state?",
                        )
                      ) {
                        resetDemo();
                        void refresh();
                      }
                    }}
                  >
                    Reset demo
                  </button>
                )}
              </div>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Entry</th>
                      <th>Date</th>
                      <th>Rating</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries
                      .filter((e) => filter === "all" || e.status === filter)
                      .map((e) => (
                        <tr key={e.id}>
                          <td>
                            <strong>{e.title}</strong>
                            <small>
                              {e.brand} · {e.branch}
                            </small>
                          </td>
                          <td>{formatDate(e.visit_date)}</td>
                          <td>{e.overall}/5</td>
                          <td>
                            <span
                              className={
                                "pill " +
                                (e.status === "draft"
                                  ? "neutral"
                                  : e.resolved
                                    ? "good"
                                    : "negative")
                              }
                            >
                              {e.status === "draft"
                                ? "Draft"
                                : e.resolved
                                  ? "Improved"
                                  : "Published"}
                            </span>
                          </td>
                          <td>
                            {e.origin === "community" ? (
                              <span className="verified-text">
                                Managed in review queue
                              </span>
                            ) : (
                              <>
                                <button
                                  className="text-button"
                                  onClick={() => setEditor(e)}
                                >
                                  Edit
                                </button>{" "}
                                <button
                                  className="danger text-button"
                                  onClick={() => void deletion(e)}
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
function App() {
  const [page, setPage] = useState<Page>(pageFromHash),
    [entries, setEntries] = useState<Entry[]>(demo ? localEntries() : []),
    [catalog,setCatalog] = useState<DirectoryBranch[]>(branches),
    [placeKey,setPlaceKey] = useState(getPlaceKey),
    [session, setSession] = useState<Session | null>(null),
    [editor, setEditor] = useState<Entry | null>(null),
    [communityPreset, setCommunityPreset] = useState<Entry | null>(null),
    [detail, setDetail] = useState<Entry | null>(null),
    [error, setError] = useState("");
  function go(p: Page) {
    setPage(p);
    location.hash = p;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function refresh() {
    try {
      const [reviews,knownPlaces]=await Promise.all([loadEntries(),loadPlaces()]);
      setEntries(reviews);setCatalog(knownPlaces);
      setError("");
    } catch (err) {
      setError("Could not load the journal. Please try again.");
      console.error(err);
    }
  }
  useEffect(() => {
    const hash = () => {
      if (location.hash !== "#entries") {setPage(pageFromHash());setPlaceKey(getPlaceKey());if(getPlaceKey())window.scrollTo({top:0});}
    };
    window.addEventListener("hashchange", hash);
    if (!client) {
      void refresh();
      return () => window.removeEventListener("hashchange", hash);
    }
    const { data } = client.auth.onAuthStateChange((_event, s) =>
      setSession(s),
    );
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener("hashchange", hash);
    };
  }, []);
  useEffect(() => {
    if (client) void refresh();
  }, [session]);
  function log(b: DirectoryBranch) {
    const category=b.category??'Restaurant';
    setCommunityPreset({ ...newEntry(), brand:b.brand,branch:b.branch,city:b.city,address:b.address,source_url:b.source_url,category,scores:Object.fromEntries(dimensions[category].map(k=>[k,3])) });
    go("community");
  }
  const publicCatalog=new Map<string,DirectoryBranch>(catalog.map(p=>[branchKey(p),p]));
  for(const e of publicEntries(entries))if(!publicCatalog.has(branchKey(e)))publicCatalog.set(branchKey(e),{brand:e.brand,branch:e.branch,city:e.city,category:e.category,address:e.address,source_url:e.source_url,id:e.place_id??undefined});
  const viewedPlace=publicCatalog.get(placeKey);
  return (
    <>
      <header className="site-header">
        <div className="nav-inner">
          <a className="logo" href="#journal" onClick={() => go("journal")}>
            <span className="logo-mark">
              B<span>!</span>
            </span>
            <span>
              B-LUCK<span className="logo-hyphen">-</span>LISTED
              <small>THE NOT-SO-GOOD JOURNAL</small>
            </span>
          </a>
          <nav aria-label="Main navigation">
            {nav
              .filter(([key]) => key !== "moderation" || isOwner(session))
              .map(([key, label]) => (
                <button
                  key={key}
                  className={page === key ? "active" : ""}
                  onClick={() => go(key)}
                >
                  {label}
                </button>
              ))}
          </nav>
          <span className="edition">
            LUCKY LLEMOS <span>●</span> PH
          </span>
        </div>
      </header>
      {demo && (
        <div className="demo-banner">
          <strong>DEMO EDITION</strong>
          <span>
            Fictional example reviews · Official branch references are neutral ·
            Browser-only storage
          </span>
        </div>
      )}
      <main>
        {error && (
          <div className="notice error" role="alert">
            {error} <button onClick={() => void refresh()}>Retry</button>
          </div>
        )}
        {page === "journal" ? (
          <Journal entries={entries} open={setDetail} go={go} />
        ) : page === "directory" ? (
          <Directory entries={entries} catalog={[...publicCatalog.values()]} log={log} />
        ) : page === 'place' ? (
          viewedPlace?<PlaceDetail place={viewedPlace} entries={entries} onReview={setDetail} onSubmit={()=>log(viewedPlace)} onBack={()=>go('directory')}/>:<section className="page-section"><Empty title="Place not found">Choose a branch from the place directory.</Empty><button className="button secondary" onClick={()=>go('directory')}>Place directory</button></section>
        ) : page === "stats" ? (
          <Statistics entries={entries} />
        ) : page === "rankings" ? (
          <section className="page-section rank-full"><span className="eyebrow">COMMUNITY RANKINGS</span><h1>Rankings<span className="red-dot"/></h1><p className="lead rankings-intro">See the places and dishes with the lowest recorded ratings, and recognize the contributors who helped document them.</p><RankingBoards entries={entries} onContribute={()=>go('community')}/></section>
        ) : page === "community" ? (
          <CommunityDesk
            key={demo ? "demo-contributor" : (session?.user.id ?? "signed-out")}
            session={session}
            preset={communityPreset}
            clearPreset={() => setCommunityPreset(null)}
            renderEditor={(entry, onSave, onCancel) => (
              <Editor
                key={entry.id}
                entry={entry}
                onSave={onSave}
                onCancel={onCancel}
                community
              />
            )}
          />
        ) : page === "moderation" ? (
          <ModerationDesk session={session} onPublish={refresh} />
        ) : (
          <Admin
            entries={entries}
            session={session}
            editor={editor}
            setEditor={setEditor}
            refresh={refresh}
            openModeration={() => go("moderation")}
          />
        )}
      </main>
      <footer>
        <div>
          <strong>B-LUCK-LISTED.</strong>
          <p>Community experiences, not universal verdicts.</p>
        </div>
        <p>
          Unlisted means no recorded negative experience, not a verified
          recommendation. Ratings reflect specific visits at specific times. No
          affiliation with the listed brands.
        </p>
        <span>
          BY LUCKY LLEMOS
          <br />
          PHILIPPINES · 2026
        </span>
      </footer>
      {detail && <Detail entry={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
