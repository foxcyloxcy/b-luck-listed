import React, { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { client, demo } from "./backend.ts";
import { formatDate, newEntry, pesos, type Entry } from "./domain.ts";
import {validateAlias,type ContributorProfile} from './rankings.ts';
import {
  statusLabels,
  methodLabels,
  maxFiles,
  validateEvidence,
  type Submission,
  type ReviewAction,
  type VerificationMethod,
  type SubmissionStatus,
} from "./community.ts";
import {
  createSubmission,
  createContributorProfile,
  loadContributorProfile,
  demoUser,
  getEvidence,
  loadSubmissions,
  moderate,
  publishSubmission,
  followUp,
  resubmit,
  uploadEvidence,
  viewEvidence,
  type Evidence,
} from "./community-backend.ts";

export const isOwner = (session: Session | null) =>
  demo || session?.user.app_metadata.journal_admin === true;
const message = (e: unknown) =>
  typeof e === "object" && e && "message" in e ? String(e.message) : String(e);
export function VerifiedBadge({ entry }: { entry: Entry }) {
  return entry.origin === "community" && entry.verified_at ? (
    <span
      className="verified-badge"
      title="This particular submitted experience was independently verified; not an endorsement of the business."
    >
      <span aria-hidden="true">✓</span> Verified experience
    </span>
  ) : null;
}
function Status({ status }: { status: SubmissionStatus }) {
  return (
    <span className={`request-status ${status}`}>{statusLabels[status]}</span>
  );
}
function Account() {
  const [signup, setSignup] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!client) return;
    setBusy(true);
    setNotice("");
    try {
      const { error, data } = signup
        ? await client.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: location.origin },
          })
        : await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (signup && !data.session)
        setNotice("Check your email for the confirmation link, then sign in.");
    } catch (e) {
      setNotice(message(e));
    } finally {
      setBusy(false);
      setPassword("");
    }
  }
  return (
    <section className="panel login">
      <span className="eyebrow">COMMUNITY ACCOUNT</span>
      <h2>{signup ? "Create your account" : "Sign in to contribute"}</h2>
      <p>
        Account details and evidence are private. A submission only becomes
        public after moderation.
      </p>
      <form onSubmit={submit}>
        <label>
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            minLength={8}
            autoComplete={signup ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
        <button className="button primary" disabled={busy}>
          {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
        </button>
      </form>
      <button
        className="text-button"
        onClick={() => {
          setSignup(!signup);
          setNotice("");
        }}
      >
        {signup
          ? "Already have an account? Sign in"
          : "New here? Create an account"}
      </button>
    </section>
  );
}
function EvidenceList({ items }: { items: Evidence[] }) {
  const [url, setUrl] = useState<string | null>(null),
    [error, setError] = useState("");
  return (
    <div className="evidence-block">
      <h4>
        Private supporting evidence ({items.length}/{maxFiles})
      </h4>
      {!items.length ? (
        <p className="muted">No evidence attached yet.</p>
      ) : (
        <ul>
          {items.map((e) => (
            <li key={e.path}>
              <span>
                {e.name} {e.type ? `· ${e.type}` : ""}
              </span>
              {e.demo ? (
                <small>Demo metadata only</small>
              ) : (
                <button
                  className="text-button"
                  onClick={async () => {
                    try {
                      setUrl(await viewEvidence(e));
                      setError("");
                    } catch (err) {
                      setError(message(err));
                    }
                  }}
                >
                  Prepare private link
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {url && (
        <p>
          <a href={url} target="_blank" rel="noopener noreferrer">
            Open evidence (link expires in 60 seconds)
          </a>
        </p>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
function EvidenceUpload({
  s,
  items,
  refresh,
}: {
  s: Submission;
  items: Evidence[];
  refresh: () => Promise<void>;
}) {
  const [files, setFiles] = useState<File[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function add() {
    setError("");
    const problem = validateEvidence(files, maxFiles - items.length);
    if (problem) {
      setError(problem);
      return;
    }
    if (!files.length) {
      setError("Select at least one new evidence file.");
      return;
    }
    setBusy(true);
    try {
      await uploadEvidence(s, files);
      setFiles([]);
      await refresh();
    } catch (e) {
      setError(message(e));
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="notice evidence-upload">
      <label>
        Add photos or receipts (up to 5 MB each)
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          multiple
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
        />
      </label>
      <span className="muted">
        {demo
          ? "Demo saves file names only. Use non-sensitive sample files."
          : "Redact payment, contact and identifying details before upload. Files are visible only to you and the moderator."}
      </span>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button
        className="button secondary"
        disabled={busy || !files.length || items.length >= maxFiles}
        onClick={() => void add()}
      >
        {busy ? "Uploading…" : "Add private evidence"}
      </button>
    </div>
  );
}
function RequestSummary({ s }: { s: Submission }) {
  return (
    <div className="request-summary">
      <div className="request-main">
        <span className="eyebrow">
          {s.entry.category} · {formatDate(s.entry.visit_date)}
        </span>
        <h3>{s.entry.title}</h3>
        <p>
          {s.entry.brand} — {s.entry.branch}, {s.entry.city}
        </p>
      </div>
      <Status status={s.status} />
    </div>
  );
}
function ReportDetails({ s }: { s: Submission }) {
  return (
    <>
      <div className="notice">
        <strong>Contributor's own report</strong>
        <p>
          These claims have not necessarily been independently confirmed. Keep
          details private until both verification steps are complete.
        </p>
      </div>
      <p>{s.entry.note}</p>
      <div className="report-scores">
        <span>
          Overall: <strong>{s.entry.overall}/5</strong>
        </span>
        {Object.entries(s.entry.scores).map(([label, n]) => (
          <span key={label}>
            {label}: <strong>{n}/5</strong>
          </span>
        ))}
        <span>Total: {pesos(s.entry.spent)}</span>
        {s.entry.wait_minutes !== null && (
          <span>Wait: {s.entry.wait_minutes} min</span>
        )}
      </div>
      {s.entry.dishes.length > 0 && (
        <div className="dish-list">
          {s.entry.dishes.map((d, i) => (
            <div key={i}>
              <strong>{d.name}</strong>
              <span>{d.rating}/5</span>
              <span>{pesos(d.price)}</span>
              <p>{d.note}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
type EditorRender = (
  entry: Entry,
  onSave: (e: Entry, files: File[]) => Promise<void>,
  cancel: () => void,
) => React.ReactNode;
function ContributorSetup({uid,onReady}:{uid:string;onReady:(p:ContributorProfile)=>void}){
  const [name,setName]=useState(''),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  return <section className="panel login contributor-setup"><span className="eyebrow">YOUR PUBLIC BYLINE</span><h2>Contribute as yourself—or a pseudonym</h2><p>Choose how you want to be credited. Your public name will appear on approved reviews and the contributor leaderboard. Your account email and supporting evidence remain private.</p><form onSubmit={async e=>{e.preventDefault();const issue=validateAlias(name);if(issue){setError(issue);return;}if(!consent)return;setBusy(true);setError('');try{onReady(await createContributorProfile(uid,name));}catch(err){setError(message(err));}finally{setBusy(false);}}}><label>Public contributor name<input required maxLength={40} minLength={3} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Pampanga Foodie"/></label><label className="check consent-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I consent to displaying this name alongside my published reviews and contributor ranking.</label><p className="muted">Choose carefully; your public identity is kept consistent across contributions. Avoid another person's name or private contact details.</p>{error&&<p role="alert" className="error">{error}</p>}<button className="button primary" disabled={busy||!consent}>{busy?'Saving…':'Save contributor name'}</button></form></section>
}
export function CommunityDesk({
  session,
  preset,
  clearPreset,
  renderEditor,
}: {
  session: Session | null;
  preset: Entry | null;
  clearPreset: () => void;
  renderEditor: EditorRender;
}) {
  const uid = demo ? demoUser : (session?.user.id ?? ""),
    [items, setItems] = useState<Submission[]>([]),
    [editor, setEditor] = useState<Entry | null>(preset),
    [selected, setSelected] = useState<string | null>(null),
    [evidence, setEvidence] = useState<Evidence[]>([]),
    [notice, setNotice] = useState(""),
    [loading, setLoading] = useState(false),
    [profile,setProfile] = useState<ContributorProfile|null>(null),
    [profileLoading,setProfileLoading] = useState(Boolean(uid)),
    [profileError,setProfileError] = useState('');
  useEffect(()=>{let cancelled=false;if(!uid){setProfile(null);setProfileLoading(false);return;}setProfileLoading(true);loadContributorProfile(uid).then(p=>{if(!cancelled)setProfile(p)}).catch(e=>{if(!cancelled)setProfileError(message(e))}).finally(()=>{if(!cancelled)setProfileLoading(false)});return()=>{cancelled=true}},[uid]);
  const selectedSubmission = items.find((s) => s.id === selected);
  async function refresh() {
    if (!uid) return;
    setLoading(true);
    try {
      const records = await loadSubmissions(uid);
      setItems(records);
      const current = records.find((s) => s.id === selected);
      if (current) setEvidence(await getEvidence(current));
    } catch (err) {
      setNotice(message(err));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (!uid) {
      setItems([]);
      setSelected(null);
      setEvidence([]);
      return;
    }
    void refresh();
  }, [uid, selected]);
  useEffect(() => {
    if (preset) {
      setEditor(preset);
      clearPreset();
    }
  }, [preset, clearPreset]);
  async function submit(entry: Entry, files: File[]) {
    const s = await createSubmission(entry, uid);
    setEditor(null);
    setSelected(s.id);
    setNotice(
      "Request received. It is private until independently verified and published.",
    );
    try {
      if (files.length) await uploadEvidence(s, files);
    } catch (e) {
      setNotice(
        `Request saved. Evidence upload needs attention: ${message(e)}. You can attach it from My requests.`,
      );
    }
    await refresh();
  }
  return (
    <section className="page-section community-page">
      <span className="eyebrow">THE COMMUNITY DESK</span>
      <div className="section-title">
        <div>
          <h1>
            Share your experience
            <span className="red-dot" />
          </h1>
          <p className="lead">
            A disappointing visit deserves context, evidence and an independent
            check. Help us document it responsibly.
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
      <div className="verification-steps">
        <div>
          <span>1</span>
          <strong>Submit privately</strong>
          <p>Describe a real visit and attach supporting evidence.</p>
        </div>
        <div>
          <span>2</span>
          <strong>Evidence review</strong>
          <p>Lucky checks the details and may ask for more information.</p>
        </div>
        <div>
          <span>3</span>
          <strong>Independent check</strong>
          <p>A separate revisit or corroboration confirms the issue.</p>
        </div>
        <div>
          <span className="blue-step">✓</span>
          <strong>Verified publication</strong>
          <p>Only an approved, redacted account can appear in the journal.</p>
        </div>
      </div>
      {demo && (
        <div className="notice">
          Private demo: contributor and moderator roles are simulated in this
          browser. Do not enter genuine personal details or upload private
          evidence; attachments retain names only.
        </div>
      )}
      {!client&&!demo?<div className="notice">Community submissions are not available until the dedicated personal database is connected.</div>:!uid ? (
        <Account />
      ) : profileLoading ? <div className="notice">Loading your contributor profile…</div> : profileError ? <div className="notice error">{profileError} <button onClick={()=>location.reload()}>Retry</button></div> : !profile ? (
        <ContributorSetup uid={uid} onReady={setProfile}/>
      ) : editor ? (
        <><div className="notice contributor-byline-preview">Contributing as <strong>{profile.display_name}</strong> · public only when approved</div>{renderEditor(editor, submit, () => setEditor(null))}</>
      ) : (
        <>
          <div className="section-title">
            <div>
              <h2>My requests</h2>
              <p>Contributing as <strong>{profile.display_name}</strong>. Track submission status and respond to the moderator.</p>
            </div>
            <button
              className="button primary"
              onClick={() => setEditor(newEntry())}
            >
              + Submit experience
            </button>
          </div>
          {notice && (
            <div className="notice" role="status">
              {notice}
            </div>
          )}
          {!items.length ? (
            <div className="empty">
              <div className="empty-icon">✳</div>
              <h3>
                {loading
                  ? "Loading requests…"
                  : "Your request history is empty"}
              </h3>
              <p>Submit your first experience when you're ready.</p>
            </div>
          ) : (
            <div className="request-layout">
              <div className="request-list">
                {items.map((s) => (
                  <button
                    key={s.id}
                    className={`request-button ${s.id === selected ? "selected" : ""}`}
                    onClick={() => {
                      setEvidence([]);
                      setSelected(s.id);
                    }}
                  >
                    <RequestSummary s={s} />
                  </button>
                ))}
              </div>
              {selectedSubmission ? (
                <article
                  className="panel request-detail"
                  key={selectedSubmission.id}
                >
                  <RequestSummary s={selectedSubmission} />
                  <p>{selectedSubmission.entry.note}</p>
                  {selectedSubmission.feedback && (
                    <div className="notice">
                      <strong>Moderator feedback</strong>
                      <p>{selectedSubmission.feedback}</p>
                    </div>
                  )}
                  <EvidenceList items={evidence} />
                  {["submitted", "needs_evidence"].includes(
                    selectedSubmission.status,
                  ) && (
                    <EvidenceUpload
                      s={selectedSubmission}
                      items={evidence}
                      refresh={refresh}
                    />
                  )}
                  {selectedSubmission.status === "needs_evidence" && (
                    <button
                      className="button primary"
                      disabled={
                        evidence.length <=
                        selectedSubmission.evidence_count_at_request
                      }
                      onClick={async () => {
                        try {
                          await resubmit(selectedSubmission);
                          setNotice("New evidence submitted for review.");
                          await refresh();
                        } catch (e) {
                          setNotice(message(e));
                        }
                      }}
                    >
                      Resubmit for review
                    </button>
                  )}
                </article>
              ) : (
                <div className="panel">
                  <h3>Select a request</h3>
                  <p>Open a request to see feedback and private evidence.</p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
export function ModerationDesk({
  session,
  onPublish,
}: {
  session: Session | null;
  onPublish: () => Promise<void>;
}) {
  const owner = isOwner(session),
    [records, setRecords] = useState<Submission[]>([]),
    [selection, setSelection] = useState<string | null>(null),
    [filter, setFilter] = useState("all"),
    [items, setItems] = useState<Evidence[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const selected = records.find((s) => s.id === selection);
  async function refresh() {
    if (!owner) return;
    try {
      const rows = await loadSubmissions(session?.user.id ?? demoUser, true);
      setRecords(rows);
      const s = rows.find((r) => r.id === selection);
      setItems(s ? await getEvidence(s) : []);
    } catch (e) {
      setError(message(e));
    }
  }
  useEffect(() => {
    if (owner) void refresh();
    else {
      setRecords([]);
      setItems([]);
      setSelection(null);
    }
  }, [owner, selection]);
  async function act(
    s: Submission,
    action: ReviewAction,
    note: string,
    method?: VerificationMethod,
  ) {
    setBusy(true);
    setError("");
    try {
      await moderate(s, action, note, method);
      await refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function publish(s: Submission, title: string, note: string) {
    setBusy(true);
    setError("");
    try {
      await publishSubmission(s, title, note);
      await refresh();
      await onPublish();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function updatePublished(
    s: Submission,
    action: "improved" | "withdraw",
    note: string,
  ) {
    setBusy(true);
    setError("");
    try {
      await followUp(s, action, note);
      await refresh();
      await onPublish();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="page-section">
      <span className="eyebrow">EDITORIAL CONTROL</span>
      <div className="section-title">
        <div>
          <h1>
            Moderation queue
            <span className="red-dot" />
          </h1>
          <p className="lead">
            First review supporting evidence, then independently confirm the
            reported issue. Both steps are required before publication.
          </p>
        </div>
        <button className="button secondary" onClick={() => void refresh()}>
          Refresh
        </button>
      </div>
      {!owner ? (
        <div className="notice">
          Owner authorization required. Sign in from the Admin desk.
        </div>
      ) : (
        <>
          {demo && (
            <div className="notice">
              Simulated owner role: nothing here reaches a shared backend.
              Verification badges in this demo are illustrative.
            </div>
          )}
          <div className="metrics community-metrics">
            {(
              [
                "submitted",
                "needs_evidence",
                "evidence_reviewed",
                "verified",
              ] as SubmissionStatus[]
            ).map((s) => (
              <div className="metric" key={s}>
                <span>{statusLabels[s]}</span>
                <strong>{records.filter((r) => r.status === s).length}</strong>
                <small>Community requests</small>
              </div>
            ))}
          </div>
          <div className="section-title">
            <h2>Review requests</h2>
            <select
              aria-label="Filter moderation status"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">All requests</option>
              {Object.entries(statusLabels).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}
          <div className="request-layout">
            <div className="request-list">
              {records
                .filter((s) => filter === "all" || s.status === filter)
                .map((s) => (
                  <button
                    key={s.id}
                    className={`request-button ${s.id === selection ? "selected" : ""}`}
                    onClick={() => {
                      setItems([]);
                      setSelection(s.id);
                    }}
                  >
                    <RequestSummary s={s} />
                  </button>
                ))}
              {!records.some(
                (s) => filter === "all" || s.status === filter,
              ) && (
                <div className="empty">
                  <h3>No matching requests</h3>
                  <p>New community submissions will appear here.</p>
                </div>
              )}
            </div>
            {selected ? (
              <article
                className="panel request-detail"
                key={`${selected.id}:${selected.status}`}
              >
                <RequestSummary s={selected} />
                <ReportDetails s={selected} />
                <EvidenceList items={items} />
                <ReviewControls
                  s={selected}
                  evidenceCount={items.length}
                  busy={busy}
                  act={act}
                  publish={publish}
                  followUp={updatePublished}
                />
              </article>
            ) : (
              <div className="panel">
                <h3>Select a request to review</h3>
                <p>
                  Evidence, verification and publication are separate decisions.
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
function ReviewControls({
  s,
  evidenceCount,
  busy,
  act,
  publish,
  followUp,
}: {
  s: Submission;
  evidenceCount: number;
  busy: boolean;
  act: (
    s: Submission,
    a: ReviewAction,
    n: string,
    m?: VerificationMethod,
  ) => Promise<void>;
  publish: (s: Submission, t: string, n: string) => Promise<void>;
  followUp: (
    s: Submission,
    action: "improved" | "withdraw",
    note: string,
  ) => Promise<void>;
}) {
  const [note, setNote] = useState(""),
    [method, setMethod] = useState<VerificationMethod>("independent_revisit"),
    [title, setTitle] = useState(s.entry.title),
    [publicNote, setPublicNote] = useState(s.entry.note),
    [confirmed, setConfirmed] = useState(false);
  return (
    <div className="review-controls">
      <h3>Editorial decision</h3>
      {s.evidence_review_note && (
        <div className="notice">
          <strong>Evidence review completed</strong>
          <p>{s.evidence_review_note}</p>
        </div>
      )}
      {s.verified_at && (
        <div className="notice verification-notice">
          <strong>
            ✓ Independent verification ·{" "}
            {s.verification_method ? methodLabels[s.verification_method] : ""}
          </strong>
          <p>{s.verification_summary}</p>
        </div>
      )}
      {s.status === "published" ? (
        <>
          <p className="muted">{s.feedback}</p>
          <h4>Post-publication correction</h4>
          <p>
            Record a verified improvement, or withdraw a report if new
            information invalidates it. Withdrawal removes the note from public
            view without deleting the private submission history.
          </p>
          <label>
            Follow-up explanation
            <textarea
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="review-actions">
            <button
              className="button secondary"
              disabled={busy || note.trim().length < 10}
              onClick={() => void followUp(s, "improved", note)}
            >
              Mark improved
            </button>
            <button
              className="button secondary reject-button"
              disabled={busy || note.trim().length < 10}
              onClick={() => {
                if (confirm("Withdraw this published report from public view?"))
                  void followUp(s, "withdraw", note);
              }}
            >
              Withdraw public report
            </button>
          </div>
        </>
      ) : s.status === "rejected" || s.status === "withdrawn" ? (
        <p className="muted">{s.feedback}</p>
      ) : (
        <>
          {s.status === "needs_evidence" ? (
            <p className="notice">
              Waiting for the contributor to add new evidence and resubmit.{" "}
              {s.feedback}
            </p>
          ) : null}
          {s.status === "verified" && (
            <div className="publish-box">
              <h4>Step 3 · Prepare public field note</h4>
              <p>
                Redact personal details in the public title and account. Check
                all place names, dish names, scores, and the verification
                summary before publishing.
              </p>
              <label>
                Public title
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label>
                Public account
                <textarea
                  rows={5}
                  value={publicNote}
                  onChange={(e) => setPublicNote(e.target.value)}
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />{" "}
                I have checked the public account and verified the specific
                experience, not the whole establishment.
              </label>
              <button
                disabled={!confirmed || busy}
                className="button primary"
                onClick={() => void publish(s, title, publicNote)}
              >
                Publish verified experience
              </button>
            </div>
          )}
          {s.status !== "needs_evidence" && s.status !== "verified" && (
            <h4>
              {s.status === "submitted"
                ? "Step 1 · Review evidence"
                : "Step 2 · Independently verify"}
            </h4>
          )}
          {s.status === "evidence_reviewed" && (
            <>
              <p className="muted">
                A receipt alone does not establish poor quality. Use a separate
                firsthand revisit or independently corroborated evidence of the
                specific issue.
              </p>
              <label>
                Verification method
                <select
                  value={method}
                  onChange={(e) =>
                    setMethod(e.target.value as VerificationMethod)
                  }
                >
                  {Object.entries(methodLabels).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label>
            {s.status === "evidence_reviewed"
              ? "Verification summary (public if approved)"
              : "Decision / feedback"}
            <textarea
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Record the reason, what you checked, or which evidence is missing. Do not include private personal details."
            />
          </label>
          <div className="review-actions">
            {["submitted", "evidence_reviewed"].includes(s.status) && (
              <button
                className="button secondary"
                disabled={
                  busy || note.trim().length < 10 || evidenceCount >= maxFiles
                }
                onClick={() => void act(s, "request_evidence", note)}
              >
                Request more evidence
              </button>
            )}
            {s.status === "submitted" && (
              <button
                disabled={
                  busy || note.trim().length < 10 || evidenceCount === 0
                }
                className="button primary"
                onClick={() => void act(s, "accept_evidence", note)}
              >
                Accept supporting evidence
              </button>
            )}
            {s.status === "evidence_reviewed" && (
              <button
                disabled={busy || note.trim().length < 10}
                className="button primary"
                onClick={() => void act(s, "verify", note, method)}
              >
                Confirm independent verification
              </button>
            )}
            <button
              disabled={busy || note.trim().length < 10}
              className="button secondary reject-button"
              onClick={() => void act(s, "reject", note)}
            >
              Reject request
            </button>
          </div>
        </>
      )}
    </div>
  );
}
