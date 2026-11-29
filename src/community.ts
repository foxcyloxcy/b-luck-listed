import { isNegative, validate, type Entry } from "./domain.ts";

export const statuses = [
  "submitted",
  "needs_evidence",
  "evidence_reviewed",
  "verified",
  "rejected",
  "published",
  "withdrawn",
] as const;
export type SubmissionStatus = (typeof statuses)[number];
export type VerificationMethod =
  | "independent_revisit"
  | "independent_corroboration";
export type Submission = {
  id: string;
  submitter_id: string;
  entry: Entry;
  status: SubmissionStatus;
  feedback: string;
  evidence_review_note: string;
  verification_method: VerificationMethod | null;
  verification_summary: string;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
  evidence_count_at_request: number;
};
export type ReviewAction =
  | "request_evidence"
  | "accept_evidence"
  | "verify"
  | "reject";
export const statusLabels: Record<SubmissionStatus, string> = {
  submitted: "Pending review",
  needs_evidence: "More evidence requested",
  evidence_reviewed: "Evidence reviewed",
  verified: "Independently verified",
  rejected: "Not approved",
  published: "Published",
  withdrawn: "Withdrawn",
};
export const methodLabels: Record<VerificationMethod, string> = {
  independent_revisit: "Independent revisit",
  independent_corroboration: "Independent corroboration",
};
export const maxFiles = 5;
export const maxFileBytes = 5 * 1024 * 1024;
export const evidenceTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

export function validateSubmission(
  entry: Entry,
  consent: boolean,
): string | null {
  if (!consent)
    return "Confirm this is a first-hand experience and you consent to moderation.";
  const issue = validate({
    ...entry,
    status: "draft",
    resolved: false,
    update_note: "",
  });
  if (issue) return issue;
  if (!isNegative(entry))
    return "A negative experience requires an overall score of 1–3 or a dish rated 1–2.";
  if (entry.note.trim().length < 20)
    return "Describe your first-hand experience in at least 20 characters.";
  if (
    entry.brand.length > 160 ||
    entry.branch.length > 160 ||
    entry.city.length > 160 ||
    entry.title.length > 250 ||
    entry.note.length > 20000 ||
    entry.dishes.length > 20
  )
    return "The place, headline or account exceeds our length limit.";
  return null;
}
export function validateEvidence(
  files: Pick<File, "size" | "type">[],
  remaining = maxFiles,
) {
  if (files.length > remaining)
    return `You can attach up to ${maxFiles} evidence files in total.`;
  if (
    files.some(
      (f) =>
        !evidenceTypes.includes(f.type) || f.size <= 0 || f.size > maxFileBytes,
    )
  )
    return "Use JPEG, PNG, WebP or PDF files up to 5 MB each.";
  return null;
}
export function reviewTransition(
  s: Submission,
  action: ReviewAction,
  note: string,
  evidenceCount: number,
  method?: VerificationMethod,
): Submission {
  const feedback = note.trim();
  if (feedback.length < 10)
    throw new Error("Enter an explanation of at least 10 characters.");
  const updated = { ...s, updated_at: new Date().toISOString() };
  if (
    action === "request_evidence" &&
    ["submitted", "evidence_reviewed"].includes(s.status) &&
    evidenceCount < maxFiles
  )
    return {
      ...updated,
      status: "needs_evidence",
      feedback,
      evidence_review_note: "",
      evidence_count_at_request: evidenceCount,
      verification_method: null,
      verification_summary: "",
      verified_at: null,
    };
  if (
    action === "accept_evidence" &&
    s.status === "submitted" &&
    evidenceCount > 0
  )
    return {
      ...updated,
      status: "evidence_reviewed",
      feedback,
      evidence_review_note: feedback,
    };
  if (
    action === "verify" &&
    s.status === "evidence_reviewed" &&
    method &&
    method in methodLabels
  )
    return {
      ...updated,
      status: "verified",
      feedback: "Independent verification complete. Awaiting publication.",
      verification_method: method,
      verification_summary: feedback,
      verified_at: new Date().toISOString(),
    };
  if (
    action === "reject" &&
    ["submitted", "needs_evidence", "evidence_reviewed", "verified"].includes(
      s.status,
    )
  )
    return { ...updated, status: "rejected", feedback };
  throw new Error(
    "That review action is not valid for the current status, or supporting evidence is missing.",
  );
}
export function verifiedPublicEntry(
  s: Submission,
  title: string,
  note: string,
): Entry {
  if (
    s.status !== "verified" ||
    !s.verified_at ||
    !s.verification_method ||
    !s.verification_summary.trim()
  )
    throw new Error(
      "Complete evidence review and independent verification before publishing.",
    );
  const result: Entry = {
    ...s.entry,
    id: s.id,
    title: title.trim(),
    note: note.trim(),
    origin: "community",
    status: "published",
    resolved: false,
    update_note: "",
    created_at: new Date().toISOString(),
    address: "",
    source_url: "",
    verification_method: s.verification_method,
    verification_summary: s.verification_summary,
    verified_at: s.verified_at,
    dishes: s.entry.dishes.map((d) => ({ ...d, note: "" })),
  };
  const issue = validate(result);
  if (issue) throw new Error(issue);
  return result;
}
