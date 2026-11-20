# Design

## Context

See `proposal.md` for motivation. Current constraints:

- `amplify/auth/resource.ts` declares `groups: ['ADMIN', 'VIEWER']` but no triggers. `amplify/backend.ts` wires only `auth` and `data`.
- The installed `@aws-amplify/backend` 1.25.1 supports `triggers` and `access` on `defineAuth`; the local type declarations confirm `postConfirmation` is a valid `TriggerEvent` and that `allow.resource(fn).to(['addUserToGroup', 'listGroupsForUser'])` is the supported grant path (`node_modules/@aws-amplify/backend-auth/lib/factory.d.ts`, `userpool_access_policy_factory.js`).
- `@aws-sdk/client-cognito-identity-provider` is already a devDependency and used by `scripts/lib/cognito-users.mjs`; `@types/aws-lambda` is installed transitively.
- The frontend derives the role from `cognito:groups` and falls back to VIEWER. Data authorization grants authenticated reads and restricts writes to `allow.group('ADMIN')`, so group assignment is currently cosmetic for VIEWERs.
- The live sandbox pool (`us-east-1_X5YJIRKso`) confirms the bug: the self-registered account has no groups.

## Goals / Non-Goals

**Goals:**

- Every confirmed self-registration holds an explicit `VIEWER` membership before its first sign-in.
- Existing groupless users can be repaired with a single operator command.
- The trigger cannot demote an admin, cannot run on non-sign-up confirmations, and cannot block account confirmation.
- Reuse the existing operator-script pattern (`assign-admin.mjs`) and Amplify's auth access policy.

**Non-Goals:**

- No in-app role administration or self-service elevation.
- No change to `roleFromGroups`, the VIEWER fallback, or data authorization rules.
- No `allow.group('VIEWER')` data rules; VIEWER remains read-via-authenticated.
- No automatic assignment for users created with `AdminCreateUser` (the E2E provisioning path). Those users are created already confirmed, do not fire PostConfirmation, and keep their explicit group assignment.

## Decisions

### 1. Use the Cognito PostConfirmation Lambda trigger, wired through Amplify

Create `amplify/auth/post-confirmation/resource.ts` with `defineFunction({ name: 'post-confirmation', entry: './handler.ts', resourceGroupName: 'auth' })` and wire it in `defineAuth`:

```ts
triggers: { postConfirmation },
access: (allow) => [
  allow.resource(postConfirmation).to(['addUserToGroup', 'listGroupsForUser']),
],
```

**Why:** the assignment happens server-side during confirmation, before the user can obtain a token, and cannot be skipped by bypassing the UI. Amplify's `access` policy scopes the IAM grant to the user pool ARN and avoids hand-written CDK policies.

**Alternatives rejected:**

- Frontend call after sign-in — bypassable, and a viewer cannot be trusted to assign their own role.
- A custom GraphQL mutation — same trust problem plus an authorization chicken-and-egg.
- Raw `userPool.grant()` in `backend.ts` — more coupling and a broader policy than the declared action list.

### 2. Filter on `triggerSource === 'PostConfirmation_ConfirmSignUp'`

The handler ignores `PostConfirmation_ConfirmForgotPassword` and any other source. This prevents a password reset from re-adding VIEWER to an admin and keeps recovery flows from mutating role membership.

### 3. List groups first, then add only when no managed group exists

The handler calls `AdminListGroupsForUser`; if `ADMIN` or `VIEWER` is present it returns without mutating. Otherwise it calls `AdminAddUserToGroup` with `VIEWER`. This satisfies "do not add VIEWER to an ADMIN" and makes repeated invocations idempotent without relying solely on the API's idempotency.

**Trade-off:** two Cognito calls per registration instead of one. Registration volume is low; correctness wins.

### 4. Swallow assignment failures after logging

Cognito calls are wrapped in `try/catch`. On failure the handler logs `{ userPoolId, userName, triggerSource, error }` to CloudWatch (no email in logs) and returns the event unchanged, so confirmation succeeds. The app's VIEWER fallback means authorization is unaffected, and the backfill command can repair the membership later.

**Alternative rejected:** rethrow so the failure is immediately visible. Cognito surfaces trigger errors to the confirming client, which would turn a recoverable role gap into a failed sign-up for the user.

### 5. One-off backfill as an operator script, not a migration Lambda

Add `scripts/backfill-viewer.mjs`, modeled on `assign-admin.mjs`. It loads the pool id from `amplify_outputs.json`, paginates `ListUsers`, lists each user's groups, and adds `VIEWER` only where neither `ADMIN` nor `VIEWER` is present. Extend `scripts/lib/cognito-users.mjs` with the list/backfill helpers and add `npm run backfill:viewer` using the same `AWS_PROFILE=personal NODE_OPTIONS=--no-network-family-autoselection` wrapper as the other AWS scripts.

**Why:** the spec requires an operator-run procedure outside the app; a script matches the existing `assign-admin` pattern, is reviewable, and is safe to rerun. A Lambda or custom resource would add deployment machinery for a one-time repair.

**Scope:** the backfill considers all users in the pool, including unconfirmed ones; assigning VIEWER early is harmless because the trigger will skip them if they already hold it.

### 6. Testing strategy

- Unit-test the handler with a mocked Cognito client: sign-up source adds VIEWER; forgot-password source does not call the client; existing ADMIN skips the add; an SDK error is logged and the event is still returned.
- Unit-test the backfill selection logic (extracted as a pure helper) for groupless, VIEWER, and ADMIN users.
- The Playwright suite cannot complete a real sign-up because it cannot read the email confirmation code, and `AdminCreateUser`/`AdminConfirmSignUp` do not fire PostConfirmation. Keep the existing ADMIN/VIEWER authorization E2E coverage; verify the trigger after deploy with the documented manual procedure (register a fresh account, confirm, check the group with the AWS CLI).
- Verify the backfill against the sandbox pool by running it and confirming a previously groupless user (for example the leftover `e2e-user@example.com`) now reports VIEWER.

## Risks / Trade-offs

- **Silent assignment failures** → log structured errors and document the backfill as the repair path; a CloudWatch alarm on the function's error metric is a future add-on.
- **Trigger latency** → two synchronous Cognito calls run inside the confirmation request. Both are low-latency admin APIs; the default function timeout is sufficient.
- **Group drift for admin-created users** → `AdminCreateUser` bypasses PostConfirmation by design; E2E provisioning already assigns groups explicitly, and the backfill covers any legacy groupless user.
- **Backfill reruns during provisioning** → the backfill is idempotent and never removes ADMIN; it can run safely alongside `npm run e2e:user`.
- **Deploy ordering** → the trigger must be deployed before the backfill runs, otherwise a user who confirms in between stays groupless. Run `sandbox:once` first, then the backfill.

## Migration Plan

1. Deploy the auth resource with `npm run sandbox:once`; this adds the function, trigger, and IAM policy.
2. Run `npm run backfill:viewer` once against the sandbox pool; it reports how many users were updated.
3. Existing users see the group in their token after their next sign-in. No data migration and no data model change.
4. Rollback: remove the trigger and access policy from `amplify/auth/resource.ts` and redeploy. Group memberships already written remain; removing them is a manual Cognito operation.

## Open Questions

- Whether to add a CloudWatch alarm for trigger errors can be decided after observing the first weeks of sandbox use; it does not change the spec or task breakdown.
