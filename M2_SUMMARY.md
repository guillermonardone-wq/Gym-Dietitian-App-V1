# M2 — Intake UI + RECOMP_ON_PROTOCOL: Summary

Branch: `claude/gym-dietitian-m2-intake-glp1` (off the completed M1 state).

## What shipped

### Part A — Intake UI + invite flow
- **Admin client creation + invite** (`/admin/clients`): Sandra creates a client
  (name, email, optional notes); the API creates the `User` in the `signed`
  lifecycle state and mints a single-use, 7-day invite. The invite link is
  surfaced with a copy button (no email sending, per scope).
- **Invite acceptance** (`/welcome/[token]`): server-validates the token with
  distinct expired / used / invalid states; the client sets a password, is
  logged in, and lands on intake. Acceptance atomically consumes the token
  (guarded on `used_at`) and moves the client `signed → intake_started` via the
  lifecycle state machine.
- **Mobile-first 7-section intake** (`/intake`): single-column, one section per
  screen, progress indicator ("Section X of 8"), large touch targets. Per-section
  autosave uses the existing `IntakeRecord` PATCH; the client can close the tab
  and resume at the first incomplete section. The UI is generated from a
  section/field config derived from `validation.ts`.
- **Submission**: `POST /api/clients/[id]/intake/submit` classifies, composes the
  pipeline-ready `nutrition-type-quiz` payload, transitions
  `intake_started → intake_complete` via the state machine, writes an audit
  entry, and emits an `intake_submitted` `EventLog` event (stub subscriber logs
  "notify Sandra"). The client sees a brand-voice completion screen.
- **Brand**: forest/terracotta/cream palette + serif headings; a lint-style test
  scans all client-facing intake copy for the prohibited words
  (transform, journey, detox, weight loss, compassionate, non-judgmental) and
  for any calorie mention.

### Part B — RECOMP_ON_PROTOCOL (fourth track)
- **Schema/enum**: `RECOMP_ON_PROTOCOL` added to `ClassificationType`; `InviteToken`
  model; nullable `PromptTemplate.classification` for template variants.
- **Classification engine**: optional GLP-1 fields on `ClassificationInput`;
  active GLP-1 routes to `RECOMP_ON_PROTOCOL` with precedence over the
  advanced/standard tracks but **not** over clinical (a clinical GLP-1 client
  keeps the clinical track and carries a `GLP1_ON_PROTOCOL` modifier). Review
  flags surface missing/unsupervised data for Sandra.
- **Macro engine**: `calcRecompOnProtocolMacros` — protein 1.2–1.6 g/kg (default
  1.6 strength, 1.2 floor), 25–30 g/meal minimum, a protective conservative
  calorie floor (not an added cut), appetite suppression scales meal count down
  (4 → 3 + fortified). All thresholds are named constants with citations.
- **Prompt template + manifest + pipeline**: a `RECOMP_ON_PROTOCOL` guide manifest
  and a classification-keyed prompt template variant (placeholder skeleton with
  the required structural guardrails). `getActiveGuidePromptTemplate` resolves a
  variant with fallback to the default. `extractGuideGenerationContext` maps the
  intake medication section onto GLP-1 fields so an on-protocol intake selects
  `RECOMP_ON_PROTOCOL` and its template end to end.

## Schema changes (migration `20260708023611_m2_recomp_on_protocol_invite_tokens`)
- `ClassificationType` += `RECOMP_ON_PROTOCOL`.
- `InviteToken` table (single-use `used_at`, `expires_at`, unique `token_hash`,
  `created_by`, `notes`).
- `PromptTemplate.classification` (nullable) + uniqueness moved to
  `(section_type, classification, version)` so a variant shares version numbers
  with the default (NULL) template.

Applies cleanly to a fresh DB; `migrate diff` reports no drift.

## Intake-API extensions made
- Added an 8th `medication` section to the intake Zod schema / `IntakeData`
  (GLP-1 fields), wired into `validateIntakeSection` / `getSectionErrors`.
- New `POST /api/clients/[id]/intake/submit` (classify + lifecycle transition +
  audit + event). No change to the existing GET/POST/PATCH shapes; PATCH
  continues to power per-section autosave (full-`data` replace, as before).
- `POST /api/clients` now accepts optional `notes` and returns the invite link;
  it creates clients in `signed` state (was `lead`).
- New public `POST /api/welcome/accept`.

## Verification
- `type-check` and `npm test` green: **248/248 tests**, 16 suites (new: invite
  service, GLP-1 classification permutations, macro-profile boundaries,
  classification bridge, prohibited-words + save/resume).
- `npm run build` passes with all new routes.
- Migrations apply cleanly to a fresh DB (no drift).
- **Pipeline (in-process, mocked Claude)**: `verify:pipeline` passes 32/32 for
  both the STANDARD client (default template) and the seeded GLP-1 client, which
  selects `RECOMP_ON_PROTOCOL` **and** its prompt-template variant. Run with:
  `TEST_CLIENT_EMAIL=test.glp1@thegymdietitian.com EXPECTED_CLASSIFICATION=RECOMP_ON_PROTOCOL npm run verify:pipeline`.
- The classification bridge is unit-tested end to end (a GLP-1 intake →
  `RECOMP_ON_PROTOCOL`), which is exactly what the submit endpoint runs.

> Note on the live HTTP walkthrough: the create-client → accept → intake →
> submit chain is verified by the build (routes compile) plus unit tests of the
> underlying services, and the pipeline selection is verified by
> `verify:pipeline`. A literal end-to-end curl run against `next start` was
> attempted but repeatedly interrupted by the sandbox's ephemeral Postgres
> pausing/resuming and the in-memory auth rate limiter — an environment
> limitation, not a code issue. On a stable environment, seed, sign in as
> Sandra, create a client, open the invite link, complete the sections across
> two sessions, submit, then run `verify:pipeline` against that client.

## Risks / prep notes for M3 (review console + validation hardening + agent ensemble)
- **Clinical detection from the 7-section intake is intentionally deferred.**
  The free-form symptom section is not mapped to the engine's structured
  GI/skin/joint ratings, so a completed 7-section intake only routes to
  `CLINICAL_ANTI_INFLAMMATORY` if that structured data is supplied separately.
  M3 should either add structured symptom capture to the intake or build a
  richer bridge — and the review console must let Sandra override
  classification (the `ClassificationOverride` model already exists).
- **Two macro paths still coexist.** The pipeline's `deriveGuideMacros` produces
  protein-forward *starter* macros for `RECOMP_ON_PROTOCOL`; the real
  `calcRecompOnProtocolMacros` (with g/kg from body weight) is unit-tested and
  ready but runs at the body-metrics/review step, not in the generation request
  (the pipeline's `ClassificationInput` carries no body weight). M3's review
  console is the natural home to run the full engine and reconcile.
- **Review flags need a surface.** Both the classification engine and the macro
  profile emit `reviewFlags` (missing dose, unsupervised use, low-bodyweight
  protein conflicts). They're persisted in the submit audit metadata but have no
  UI yet — the M3 review console should render them.
- **`PromptTemplate` NULL uniqueness.** Postgres treats NULLs as distinct, so the
  `(section_type, classification, version)` unique does not by itself prevent two
  default (NULL-classification) rows; the seed guards idempotency with
  findFirst+create. If strict single-default enforcement is wanted, add a partial
  unique index in M3.
- **Prompt templates are placeholders.** Both the default and the
  `RECOMP_ON_PROTOCOL` variant are clearly-marked placeholders awaiting Sandra's
  master prompts before any real client guide is generated.
- **Auth rate limiter is in-memory/per-instance** (carried over from M1) — still
  ineffective on serverless and it complicated local E2E; worth replacing with
  an edge/KV limiter alongside the M3 validation hardening.
