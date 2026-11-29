import { client, saveEntry, localEntries, requireDemo } from "./backend.ts";
import { type Entry } from "./domain.ts";
import {validateAlias,type ContributorProfile} from './rankings.ts';
import {
  type Submission,
  type ReviewAction,
  type VerificationMethod,
  reviewTransition,
  verifiedPublicEntry,
  validateEvidence,
  maxFiles,
} from "./community.ts";

const key = "blucklisted-demo-submissions-v2",
  evidenceKey = "blucklisted-demo-evidence-v2";
export const demoUser = "demo-contributor";
const bucket = "submission-evidence";
export type Evidence = {
  name: string;
  path: string;
  type?: string;
  demo?: boolean;
};
function localRead<T>(key: string, fallback: T): T {
  requireDemo();
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
const localSubmissions = () => localRead<Submission[]>(key, []);
const localEvidence = () =>
  localRead<Record<string, Evidence[]>>(evidenceKey, {});
export async function loadContributorProfile(userId:string):Promise<ContributorProfile|null>{
  if(!client)return localRead<ContributorProfile|null>('blucklisted-demo-profile',null);
  const {data,error}=await client.from('contributor_profiles').select('public_id,display_name').eq('user_id',userId).maybeSingle();
  if(error)throw error;return data as ContributorProfile|null;
}
export async function createContributorProfile(userId:string,name:string):Promise<ContributorProfile>{
  const issue=validateAlias(name);if(issue)throw Error(issue);
  if(!client){requireDemo();const existing=await loadContributorProfile(userId);if(existing)return existing;const p={public_id:crypto.randomUUID(),display_name:name.trim()};localStorage.setItem('blucklisted-demo-profile',JSON.stringify(p));return p;}
  const {data,error}=await client.from('contributor_profiles').insert({user_id:userId,display_name:name.trim()}).select('public_id,display_name').single();
  if(error){if(error.code==='23505')throw Error('This name is already in use, or your profile already exists. Choose another name or refresh.');throw error;}
  return data as ContributorProfile;
}
function updateLocal(s: Submission) {
  requireDemo();
  localStorage.setItem(
    key,
    JSON.stringify([s, ...localSubmissions().filter((x) => x.id !== s.id)]),
  );
}
export async function loadSubmissions(
  userId: string,
  admin = false,
): Promise<Submission[]> {
  if (!client)
    return localSubmissions().filter((s) => admin || s.submitter_id === userId);
  let query = client
    .from("community_submissions")
    .select("*")
    .order("created_at", { ascending: false });
  if (!admin) query = query.eq("submitter_id", userId);
  const { data, error } = await query;
  if (error) throw error;
  return data as Submission[];
}
export async function createSubmission(
  entry: Entry,
  userId: string,
): Promise<Submission> {
  const profile=await loadContributorProfile(userId);
  if(!profile)throw Error('Choose a public contributor name before submitting.');
  const id = entry.id,
    now = new Date().toISOString();
  const clean: Entry = {
    ...entry,
    status: "draft",
    resolved: false,
    update_note: "",
  };
  delete clean.origin;
  delete clean.verified_at;
  delete clean.verification_method;
  delete clean.verification_summary;
  delete clean.contributor_id;
  delete clean.contributor_name;
  const s: Submission = {
    id,
    submitter_id: userId,
    entry: clean,
    status: "submitted",
    feedback: "",
    evidence_review_note: "",
    evidence_count_at_request: 0,
    verification_method: null,
    verification_summary: "",
    verified_at: null,
    created_at: now,
    updated_at: now,
  };
  if (!client) {
    updateLocal(s);
    return s;
  }
  const { data, error } = await client
    .from("community_submissions")
    .insert({ id, submitter_id: userId, entry: clean, consent: true })
    .select("*")
    .single();
  if (error) throw error;
  return data as Submission;
}
export async function getEvidence(s: Submission): Promise<Evidence[]> {
  if (!client) return localEvidence()[s.id] ?? [];
  const folder = `${s.submitter_id}/${s.id}`;
  const { data, error } = await client.storage
    .from(bucket)
    .list(folder, { limit: maxFiles });
  if (error) throw error;
  return data
    .filter((f) => /^evidence-[1-5]$/.test(f.name))
    .map((f) => ({
      name: f.name,
      path: `${folder}/${f.name}`,
      type: f.metadata?.mimetype,
    }));
}
export async function uploadEvidence(s: Submission, files: File[]) {
  const existing = await getEvidence(s);
  const problem = validateEvidence(files, maxFiles - existing.length);
  if (problem) throw new Error(problem);
  if (!["submitted", "needs_evidence"].includes(s.status))
    throw new Error(
      "Evidence can only be added while your request is pending or more evidence is requested.",
    );
  if (!client) {
    const all = localEvidence(),
      added = files.map((f, i) => ({
        name: f.name,
        path: `demo/${s.id}/${existing.length + i + 1}`,
        type: f.type,
        demo: true,
      }));
    localStorage.setItem(
      evidenceKey,
      JSON.stringify({ ...all, [s.id]: [...existing, ...added] }),
    );
    return;
  }
  const used = new Set(existing.map((f) => f.name));
  for (const f of files) {
    const slot = Array.from(
      { length: maxFiles },
      (_, i) => `evidence-${i + 1}`,
    ).find((n) => !used.has(n));
    if (!slot) throw new Error("All evidence slots are filled.");
    const path = `${s.submitter_id}/${s.id}/${slot}`;
    const { error } = await client.storage
      .from(bucket)
      .upload(path, f, { contentType: f.type, upsert: false });
    if (error) throw error;
    used.add(slot);
  }
}
export async function viewEvidence(e: Evidence): Promise<string | null> {
  if (!client) {requireDemo();return null;}
  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUrl(e.path, 60);
  if (error) throw error;
  return data.signedUrl;
}
export async function resubmit(s: Submission) {
  if (s.status !== "needs_evidence")
    throw new Error("This request is not awaiting additional evidence.");
  if (!client) {
    if ((await getEvidence(s)).length <= s.evidence_count_at_request)
      throw new Error("Add new evidence before resubmitting.");
    updateLocal({
      ...s,
      status: "submitted",
      feedback: "",
      updated_at: new Date().toISOString(),
    });
    return;
  }
  const { error } = await client.rpc("resubmit_community_submission", {
    submission_id: s.id,
  });
  if (error) throw error;
}
export async function moderate(
  s: Submission,
  action: ReviewAction,
  note: string,
  method?: VerificationMethod,
) {
  if (!client) {
    updateLocal(
      reviewTransition(s, action, note, (await getEvidence(s)).length, method),
    );
    return;
  }
  const { error } = await client.rpc("review_community_submission", {
    submission_id: s.id,
    review_action: action,
    review_note: note,
    verification_kind: method ?? null,
  });
  if (error) throw error;
}
export async function publishSubmission(
  s: Submission,
  title: string,
  note: string,
) {
  const entry = verifiedPublicEntry(s, title, note);
  if (!client) {
    const profile=await loadContributorProfile(s.submitter_id);
    if(!profile)throw Error('Contributor profile missing.');
    await saveEntry({...entry,contributor_id:profile.public_id,contributor_name:profile.display_name});
    updateLocal({
      ...s,
      status: "published",
      feedback: "Your verified field note is published.",
      updated_at: new Date().toISOString(),
    });
    return;
  }
  const { error } = await client.rpc("publish_community_submission", {
    submission_id: s.id,
    public_title: entry.title,
    public_note: entry.note,
  });
  if (error) throw error;
}
export async function followUp(
  s: Submission,
  action: "improved" | "withdraw",
  note: string,
) {
  if (s.status !== "published" || note.trim().length < 10)
    throw new Error("A published report and an explanatory note are required.");
  if (!client) {
    const e = localEntries().find((e) => e.id === s.id);
    if (!e) throw new Error("Published report missing.");
    await saveEntry(
      action === "withdraw"
        ? { ...e, status: "draft" }
        : { ...e, resolved: true, update_note: note.trim() },
    );
    updateLocal({
      ...s,
      status: action === "withdraw" ? "withdrawn" : "published",
      feedback: note.trim(),
      updated_at: new Date().toISOString(),
    });
    return;
  }
  const { error } = await client.rpc("follow_up_community_submission", {
    submission_id: s.id,
    follow_up_action: action,
    follow_up_note: note.trim(),
  });
  if (error) throw error;
}
