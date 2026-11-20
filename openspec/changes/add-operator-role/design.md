# Design

## Context

Auth is defined in `amplify/auth/resource.ts` with groups `ADMIN` and `VIEWER`. Every data model is `allow.authenticated().to(['read'])` plus `allow.group('ADMIN')`. On the client, `roleFromGroups` returns ADMIN when the `cognito:groups` claim contains ADMIN and otherwise VIEWER; `<Can role="X">` renders children only when the current role equals X exactly. A post-confirmation Lambda adds new sign-ups to VIEWER, and `scripts/backfill-viewer.mjs` repairs groupless users. ADMIN is granted with `scripts/assign-admin.mjs` using `setUserRole` in `scripts/lib/cognito-users.mjs`. Group membership is baked into the access token, so changes appear after the next sign-in.

## Goals / Non-Goals

**Goals:**
- A least-privilege role for door volunteers, enforced by the data service.
- Existing ADMIN and VIEWER behaviour unchanged.
- Role precedence that cannot lock out an ADMIN from operator controls.

**Non-Goals:**
- In-app role management.
- Limiting an operator's created saints to "visitors only" at the data layer (not expressible with group rules).
- Headcount write rules (added with the headcount model in its own change).

## Decisions

**Add an `OPERATOR` Cognito group and rank roles ADMIN > OPERATOR > VIEWER.** `roleFromGroups` returns the highest role present. An operator typically also holds VIEWER from sign-up; precedence makes that harmless. Alternative: make OPERATOR mutually exclusive with VIEWER. Rejected because sign-up auto-assigns VIEWER and removing groups on promotion adds failure modes.

**Per-model data rules instead of a broad grant.** Add `allow.group('OPERATOR').to([...])` to exactly: `Attendance` (`create`, `delete`), `Saint` (`create`), and `SaintTag` (`create`). Everything else stays ADMIN-only. Operators read through the existing authenticated rule. Because the rules live on the data service, a direct API call by an operator is rejected for anything else (verified by e2e).

**`Can` becomes "at least this role".** Change the check from equality to a rank comparison and export a small `hasRole(current, minimum)` helper. The default minimum stays ADMIN, so existing `<Can>` usages are unaffected; operator-capable controls use `role="OPERATOR"` and ADMINs automatically see them. Existing usages that pass `role="VIEWER"` (if any) must be audited, because under the new rule they would show to everyone.

**Operator is granted like admin, outside the app.** Add `scripts/assign-operator.mjs` (and `npm run assign:operator`) reusing `setUserRole` with `group: 'OPERATOR'`. Its group-swap behaviour (whether it removes other managed groups) must be checked against the existing helper and its tests so granting OPERATOR to an ADMIN never downgrades them.

**Treat OPERATOR as a managed group everywhere groups are enumerated.** The post-confirmation handler's "already holds ADMIN" check and the backfill's "has a managed group" check both widen to ADMIN, OPERATOR, or VIEWER. The handler stays idempotent and non-blocking on failure.

## Risks / Trade-offs

- [An operator can create arbitrary saints, not only visitors] → accepted for a volunteer role; they cannot edit or delete them afterwards, and an ADMIN can clean up.
- [Silent privilege widening if `Can` semantics change under existing call sites] → audit all `<Can role=...>` usages as part of the change and cover with unit tests.
- [Promoted users do not see the role until they sign in again] → already documented for ADMIN; document it for OPERATOR as well.
- [Operator delete on `Attendance` allows deleting any attendance row, including from past meetings] → accepted; attendance deletes are the un-mark operation and cannot be scoped per meeting with group rules.
