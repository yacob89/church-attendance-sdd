# Goldfish Review Report

**Target:** `openspec/changes/auto-assign-viewer-on-registration/design.md` (`1-98, full file`)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |
| `egm-inventive-catalyst` | completed |

**Verified baseline (agreed by both reviewers):** the platform mechanism is correct. `postConfirmation` is a valid `defineAuth` trigger, `addUserToGroup`/`listGroupsForUser` are valid Amplify access-policy actions mapping to `cognito-idp:AdminAddUserToGroup`/`AdminListGroupsForUser`, and the cited scripts/helpers (`assign-admin.mjs`, `cognito-users.mjs`, `amplify-outputs.mjs`, `roleFromGroups`) and data rules exist as described. The findings below concern the design's reasoning and trade-offs, not its API usage.

## Prioritized Findings (Blockers -> Major -> Nits)

### The explicit-role invariant is asserted but never load-bearing - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** `Lines 10, 15-19, 22-27, 62` (also proposal.md lines 5-6, 25; spec.md line 7)
* **Discrepancy Description**: The design states group assignment is "currently cosmetic for VIEWERs" (line 10), keeps the `roleFromGroups` fallback, and explicitly declines `allow.group('VIEWER')` data rules (lines 25-26). After this change, no code path reads the VIEWER group to make a decision, so a user the trigger misses is indistinguishable at runtime from one it caught. The proposal's root cause ("authorization works by accident rather than by data") and its claim that "every authenticated user holds an explicit managed group" are therefore maintained by hope and a manual script, not by the system.
* **Rationale & Recommendation**: This is the central YAGNI/compromise question: the change adds a Lambda, an IAM grant, a backfill script, tests, and docs to duplicate behavior the app already provides implicitly. Resolve one way: (a) defer until a concrete consumer exists (a real `allow.group('VIEWER')` rule, an audit report, or an operator workflow that reads membership); (b) make membership load-bearing after the backfill — move reads to `allow.group('VIEWER')` so a groupless user fails closed and drift becomes a visible 401 (inverting migration order so the backfill precedes the data-rule deploy, and extending rollback); or (c) if neither is in scope, instrument the fallback so a missed user is observable instead of silently masked. Do not ship a change whose only justification is that the data looks right in Cognito.

### Synchronous trigger uses a 3-second default timeout, so "cannot block confirmation" is over-stated - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** `Lines 19, 42, 56, 60-64, 84`
* **Discrepancy Description**: `defineFunction` defaults `timeoutSeconds` to 3 (`node_modules/@aws-amplify/backend-function/lib/factory.js` line 102), and Amplify does not override it when wiring auth triggers. The handler performs a cold start, SDK client init, `AdminListGroupsForUser`, and `AdminAddUserToGroup` within Cognito's 5-second trigger budget — no headroom. On timeout Cognito can surface the failure to the confirming client, so the goal "the trigger cannot block account confirmation" (line 19) is not actually met. The `try/catch` in Decision 4 covers SDK call errors only; it does not cover timeout, OOM, or module-initialization failure. Line 84 asserts "the default function timeout is sufficient" without stating the number compared against.
* **Rationale & Recommendation**: Set `timeoutSeconds` explicitly to 5 (the Cognito cap) and rewrite line 84 with real figures. Qualify the guarantee ("handler-level SDK failures are swallowed; infrastructure failures can still surface") or configure the trigger so failures are non-blocking. Note that Cognito retries a failed trigger once, so the failure metric must dedupe by `userName` + `triggerSource` or it will double count.

### Silent assignment failures are not operationalized, and the proposed error-metric alarm cannot fire - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** `Lines 60-64, 83, 98` (also spec.md lines 29-32)
* **Discrepancy Description**: The spec requires a failure to be "recorded for operator follow-up," but the design only writes a CloudWatch log line and defers the alarm to Open Questions (line 98). Worse, because Decision 4 swallows the error and returns the event, the Lambda invocation succeeds — so the Lambda `Errors` metric stays at zero and the "future add-on" alarm on that metric (line 83) would never fire. A log no one watches is not a follow-up path, and the only repair is a human remembering to run the backfill.
* **Rationale & Recommendation**: Turn the failure into a signal in the same deploy: emit a CloudWatch EMF custom metric (e.g. `ViewerAssignmentFailed`) and ship a metric alarm with the change, or route the failed `userName` to a durable repair store drained by reconciliation. If the failure is meant to be invisible, rethrow instead so the platform error signal works. Also verify the "no email in logs" claim: `event.userName` is a generated UUID under the email-alias pool today, but would become PII if the pool ever uses email-as-username; prefer a stable non-PII identifier.

### A one-off backfill against a drift generator that never stops - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Lines 66-72, 85, 87`
* **Discrepancy Description**: The design concedes that `AdminCreateUser` bypasses the trigger (lines 27, 85) and that E2E provisioning creates users outside it, then frames repair as a single operator run. The condition producing groupless users is structural — admin-created users, imports, future identity providers — not a historical accident. A one-off script is correct on day one and stale by the first admin invitation.
* **Rationale & Recommendation**: Keep `backfill:viewer` as the manual entry point, but describe it as the manual mode of a recurring reconciliation: schedule the same logic, or make invitation/provisioning runbooks assign a group as part of their procedure so the generator stops producing drift. Exclude deliberately groupless service/test identities, and keep report-only vs mutate modes clearly separated.

### The invariant is universal in the spec/proposal but narrowly scoped in the design - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Line 27` (vs proposal.md line 25; spec.md line 7)
* **Discrepancy Description**: The spec's ADDED requirement says "every registered user holds an explicit role before their first sign-in," and the proposal says "every authenticated user holds an explicit managed group." The design's Non-Goal excludes every `AdminCreateUser` user — a class of registered users. One of the two is false. As written, the change will archive a requirement the system does not satisfy, and a later reader will believe the invariant holds.
* **Rationale & Recommendation**: Either narrow the spec/proposal wording to "every self-service registered user," stating the admin-created path as an explicit exception with its own operator guarantee, or extend the requirement to all users and make the reconciliation from the previous finding the satisfying mechanism. Do not archive the universal wording unchanged.

### The change's central behavior has only manual verification - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Line 78` (also tasks.md 3.3)
* **Discrepancy Description**: The design concludes Playwright cannot complete a real sign-up because it cannot read the email code, and therefore verification is a documented manual procedure. That does not follow: the browser is not the only client. A Node script can call `SignUp`, confirm programmatically, read groups with `AdminListGroupsForUser`, and delete the user. The Playwright limitation establishes only that the browser cannot do it, so the change's single new behavior has zero repeatable regression coverage and the manual step is not encoded anywhere.
* **Rationale & Recommendation**: Add a scripted smoke check covering sign-up, confirmation, group listing, and cleanup, runnable locally and as a post-deploy gate, with an ephemeral identity and guaranteed cleanup (including on failure). Verify empirically whether `AdminConfirmSignUp` fires PostConfirmation — reports are mixed — before building on either path.

### List-groups-before-add buys a second Cognito call and IAM permission for a harmless state - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 54-58` (also goal line 19)
* **Discrepancy Description**: `AdminListGroupsForUser` exists solely to avoid adding VIEWER to a user who already has ADMIN. In the normal flow an ADMIN is assigned only after sign-up (`assign:admin` / E2E provisioning), so a user completing `PostConfirmation_ConfirmSignUp` cannot already be ADMIN except through unusual pre-provisioning. Even then, adding VIEWER alongside ADMIN is harmless: `roleFromGroups` prioritizes ADMIN, and `setUserRole` removes the other managed group on the next assignment. `AdminAddUserToGroup` is already idempotent, so the list call is not needed for idempotency either.
* **Rationale & Recommendation**: Add VIEWER unconditionally (one call, one IAM action, one fewer test case). If the spec's "do not add VIEWER to ADMIN" scenario is non-negotiable, keep it but state that it defends a state with no user-facing effect, and drop `listGroupsForUser` from the access policy if otherwise unused. This is the biggest available simplification.

### Backfill adds a parallel group-listing path and more machinery than a one-off repair needs - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 66-72` (also tasks.md 2.1-2.2; `scripts/lib/cognito-users.mjs` lines 11, 51-82)
* **Discrepancy Description**: `cognito-users.mjs` already owns `MANAGED_GROUPS` and `setUserRole` (list groups, add/remove managed groups). The design adds a second listing helper, a pure selection helper, `--dry-run`, pagination, and dedicated unit tests. For a one-time repair of a small pool this is more surface than the minimum, and the new listing path risks diverging from `setUserRole`.
* **Rationale & Recommendation**: Factor a shared `listManagedGroups`/`addManagedGroup` out of `setUserRole` and build the backfill on it rather than adding a parallel helper. Keep `--dry-run`; reconsider whether the separate pure helper and its tests earn their keep.

### The role model is now defined in a third place - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 33, 54-56` (also `src/shared/auth/roles.ts` lines 1-16; `scripts/lib/cognito-users.mjs` line 11)
* **Discrepancy Description**: ADMIN/VIEWER already live in the frontend (`ROLES`) and the scripts (`MANAGED_GROUPS`); the trigger handler will hardcode them again. The design does not address a shared source of truth, so the three definitions can drift.
* **Rationale & Recommendation**: Define the managed group names once in a backend-shared module (e.g. `amplify/auth/roles.ts` or a small shared constants file importable by the Lambda and scripts). If a shared module is awkward across the Lambda boundary, explicitly note the duplication and keep it to two constants.

### Backfill includes unconfirmed/abandoned sign-ups - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** `Line 72` (also spec.md line 36)
* **Discrepancy Description**: The design assigns VIEWER to unconfirmed accounts and calls it harmless because the trigger will skip them. It is harmless to the trigger, but abandoned or typo-email sign-ups now carry a role. Any future audit that counts VIEWERs, or any future rule that grants on VIEWER membership, will include identities that never proved control of their email. The spec's "every existing user" intent is registered users.
* **Rationale & Recommendation**: Decide explicitly. Either restrict the backfill to `UserStatus === 'CONFIRMED'`, or keep all statuses and document the rationale and audit consequence. Filtering by status makes the summary less absolute and needs a status mapping; not filtering leaves a latent overcount.

### Decision 4's safety is contingent on the fallback non-goal, and the coupling is unmarked - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Line 62` (vs lines 25-26)
* **Discrepancy Description**: "The app's VIEWER fallback means authorization is unaffected" is the entire justification for swallowing failures. If the invariant is ever made load-bearing, the same decision becomes a silent denial of read access for every user the trigger misses. The design states the two decisions independently and never records that one depends on the other.
* **Rationale & Recommendation**: Add an explicit dependency note: swallowing is safe only while `roleFromGroups` falls back to VIEWER; if data rules ever require the VIEWER group, this decision must be revisited and a compensating repair path added before that change deploys.

### The backfill must not reuse the existing `setUserRole` helper - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Lines 68-70` (also `scripts/lib/cognito-users.mjs` lines 51-82)
* **Discrepancy Description**: The design says the backfill "adds VIEWER only where neither ADMIN nor VIEWER is present," but the natural helper to reuse is `setUserRole`, which removes the other managed group (lines 61-71) before adding. A backfill built on it would strip ADMIN from every admin it touches — precisely what the spec forbids. The design never forbids the reuse, and the selection helper in tasks 2.1 tests selection, not the write path.
* **Rationale & Recommendation**: State in Decision 5 that the backfill calls `AdminAddUserToGroup` directly and must not call `setUserRole`, and add an assertion that an ADMIN-only user is unchanged after a backfill run. Separate "set role" (replace semantics) from "ensure role" (additive semantics).

### Rollback is asymmetric and leaves an unmodeled pool state - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Line 94`
* **Discrepancy Description**: Rollback removes the trigger and policy but leaves VIEWER memberships in place, removable only by a manual Cognito operation. If rollback is triggered because the assignment behavior itself was wrong (e.g. it assigned roles to identities that should not have them), there is no reviewed command to undo it, and an operator would improvise against production.
* **Rationale & Recommendation**: Give the backfill script a symmetric removal mode, or document the exact removal procedure and its blast radius. A removal mode must require an explicit flag with dry-run by default, and should acknowledge the pool cannot distinguish trigger-assigned from pre-existing memberships.

### Design and tasks overlap on implementation specifics - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 33-42, 68, 76-79` (also tasks.md lines 6-14)
* **Discrepancy Description**: The Decisions section repeats code-level detail (exact handler steps, npm wrapper flags, test cases) that tasks.md already carries, creating two places to maintain. The design should stay at the interface/data-flow/decision level.
* **Rationale & Recommendation**: Keep design.md at the interface/data-flow/decision level and let tasks.md own exact steps and commands. The code snippet in Decision 1 is fine as an interface illustration; the rest can be summarized.
