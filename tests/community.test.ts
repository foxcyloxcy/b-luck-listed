import test from "node:test";
import assert from "node:assert/strict";
import { examples } from "../src/directory.ts";
import { publicEntries } from "../src/domain.ts";
import {
  validateSubmission,
  validateEvidence,
  reviewTransition,
  verifiedPublicEntry,
  type Submission,
} from "../src/community.ts";
const make = (): Submission => ({
  id: "00000000-0000-4000-8000-000000000010",
  submitter_id: "private-user",
  entry: examples[0],
  status: "submitted",
  feedback: "",
  evidence_review_note: "",
  evidence_count_at_request: 0,
  verification_method: null,
  verification_summary: "",
  verified_at: null,
  created_at: "2026-11-25T00:00:00Z",
  updated_at: "2026-11-25T00:00:00Z",
});
test("submission requires firsthand consent and negative rating", () => {
  assert.match(validateSubmission(examples[0], false)!, /Confirm/);
  assert.equal(validateSubmission(examples[0], true), null);
  assert.match(
    validateSubmission({ ...examples[0], overall: 5, dishes: [] }, true)!,
    /negative/,
  );
});
test("evidence types, sizes and limits are validated", () => {
  assert.equal(validateEvidence([{ type: "image/png", size: 1024 }]), null);
  assert.match(validateEvidence([{ type: "text/html", size: 100 }])!, /JPEG/);
  assert.match(
    validateEvidence([{ type: "image/png", size: 6 * 1024 * 1024 }])!,
    /5 MB/,
  );
  assert.match(
    validateEvidence([{ type: "image/png", size: 1 }], 0)!,
    /5 evidence/,
  );
});
test("cannot verify before evidence review or publish before verification", () => {
  const s = make();
  assert.throws(
    () =>
      reviewTransition(
        s,
        "verify",
        "Independent visit confirms it",
        1,
        "independent_revisit",
      ),
    /not valid/,
  );
  assert.throws(
    () => verifiedPublicEntry(s, s.entry.title, s.entry.note),
    /Complete evidence/,
  );
  assert.throws(
    () => reviewTransition(s, "accept_evidence", "Checked the receipt", 0),
    /missing/,
  );
});
test("published community note is redacted and verified", () => {
  const evidence = reviewTransition(
    make(),
    "accept_evidence",
    "Checked original supporting evidence",
    1,
  );
  const confirmed = reviewTransition(
    evidence,
    "verify",
    "Separate firsthand revisit confirmed the issue",
    1,
    "independent_revisit",
  );
  const entry = verifiedPublicEntry(
    confirmed,
    "Public title",
    "Redacted public account of the experience.",
  );
  assert.equal(entry.origin, "community");
  assert.equal(entry.verification_method, "independent_revisit");
  assert.equal(entry.address, "");
  assert.equal(entry.source_url, "");
  assert.equal(entry.dishes[0].note, "");
  assert.equal(publicEntries([entry]).length, 1);
  assert.equal(publicEntries([{ ...entry, verified_at: null }]).length, 0);
});
test("more evidence and rejection are distinct from verified", () => {
  const s = reviewTransition(
    make(),
    "request_evidence",
    "Please provide a clearer receipt.",
    1,
  );
  assert.equal(s.status, "needs_evidence");
  assert.equal(s.evidence_count_at_request, 1);
  const rejected = reviewTransition(
    s,
    "reject",
    "Unable to corroborate the report.",
    1,
  );
  assert.equal(rejected.status, "rejected");
  assert.throws(
    () => verifiedPublicEntry(rejected, "x", "y"),
    /Complete evidence/,
  );
});
