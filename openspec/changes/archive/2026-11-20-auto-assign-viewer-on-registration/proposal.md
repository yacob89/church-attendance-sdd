# Proposal

## Why

Self-registered users are not placed in any Cognito group. The live sandbox confirms it: the account created through the sign-up flow has an empty group list. The app currently masks this with a fallback (`roleFromGroups` treats a missing claim as VIEWER), so authorization works by accident rather than by data. Any future rule that checks actual group membership — a server-side `allow.group('VIEWER')`, an audit report, or an operator looking at Cognito — sees a user with no role at all.

## What Changes

- Add a Cognito PostConfirmation trigger that adds a newly confirmed self-registered user to the `VIEWER` group.
- Restrict the trigger to the `PostConfirmation_ConfirmSignUp` source so password-reset confirmations and other events do not mutate role membership.
- Keep the trigger idempotent: re-running it for a user already in `VIEWER` succeeds, and a user who already belongs to `ADMIN` is never demoted or given a second group.
- Grant the trigger function `cognito-idp:AdminAddUserToGroup` through Amplify's auth access policy rather than hand-written IAM.
- Add a one-off backfill command (`npm run backfill:viewer`) that adds every existing user with no managed group to `VIEWER`, fixing accounts registered before this change.
- Document the registration behavior and the backfill procedure in the README.
- Leave `npm run assign:admin`, the VIEWER fallback in `roleFromGroups`, and all data authorization rules unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `access-control`: role assignment now happens at registration. A confirmed self-registration is placed in `VIEWER`, and existing groupless users are backfilled, so every authenticated user holds an explicit managed group rather than relying solely on the derivation fallback.

## Impact

- `amplify/auth/resource.ts` — declare the `postConfirmation` trigger and its access policy.
- `amplify/auth/post-confirmation/` — new function resource and handler.
- `scripts/backfill-viewer.mjs` and `scripts/lib/cognito-users.mjs` — one-off backfill over existing users.
- `package.json` — add the `backfill:viewer` script.
- `README.md` — document registration assignment and backfill.
- Tests — unit coverage for the handler's source filtering and idempotency, plus a documented post-deploy check that a fresh registration lands in `VIEWER`. The Playwright suite cannot complete a real sign-up because it cannot read the email confirmation code.
- Deployment — requires `npm run sandbox:once` to create the trigger, then `npm run backfill:viewer` once against the sandbox pool.
- No data model or GraphQL API changes. No breaking changes. Existing users keep their current effective role; backfilled users see the group in their token after their next sign-in.
