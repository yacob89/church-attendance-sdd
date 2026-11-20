# Tasks

## 1. Backend groups and data rules

- [x] 1.1 Add `OPERATOR` to the groups in `amplify/auth/resource.ts`; verify `npm run typecheck` passes and the group appears in the sandbox user pool after deployment.
- [x] 1.2 In `amplify/data/resource.ts`, add `allow.group('OPERATOR')` rules limited to `create` and `delete` on `Attendance`, `create` on `Saint`, and `create` on `SaintTag`; verify with the role e2e tests in group 5 that these succeed and every other write is rejected.

## 2. Client role model

- [x] 2.1 Update `src/shared/auth/roles.ts` with `OPERATOR`, a rank order, `hasRole(current, minimum)`, and `roleFromGroups` returning the highest role present; verify unit tests cover no groups, VIEWER only, VIEWER plus OPERATOR, OPERATOR plus ADMIN, and non-array input.
- [x] 2.2 Update `useRole` to expose the role and an at-least check, and change `<Can>` to render for any role at or above the requested one (default ADMIN); verify `useRole.test.tsx` and a new `Can` test cover viewer, operator, and admin against admin-only and operator-level controls.
- [x] 2.3 Audit every `<Can role=...>` usage across `src/` and fix any that relied on exact-match semantics; verify with a recorded search result in the task notes and `npm run typecheck`.
  - Audit result (`grep -rn "<Can" src/`): 19 non-test occurrences across `TagsPage.tsx` (4), `SaintDetailPage.tsx` (1), `SaintsPage.tsx` (4), `MeetingTypesPage.tsx` (4), `MeetingsPage.tsx` (4), and `MeetingDetailPage.tsx` (2); all 19 are bare `<Can>` (default `ADMIN`), zero usages relied on exact-match semantics or `role="VIEWER"`.

## 3. Group plumbing and operations

- [x] 3.1 Widen the managed-group set in `amplify/auth/post-confirmation/handler.ts` so a user already in ADMIN or OPERATOR is not given VIEWER; verify `handler.test.ts` covers ADMIN, OPERATOR, plain sign-up, repeated confirmation, and assignment failure.
- [x] 3.2 Extend `scripts/lib/cognito-users.mjs` and `scripts/backfill-viewer.mjs` to treat OPERATOR as managed and confirm that granting a role never removes a higher role; verify `cognito-users.test.mjs` and a `npm run backfill:viewer -- --dry-run` run.
- [x] 3.3 Add `scripts/assign-operator.mjs` and an `assign:operator` npm script mirroring `assign-admin`; verify with a dry run or test user that the command reports success and prints the sign-in-again notice.

## 4. Interface behaviour

- [x] 4.1 Make sure existing admin-only controls stay hidden from OPERATORs and viewers while operator-level controls (added by later changes) use the operator minimum role; verify by signing in as each role in the dev app and checking the saint, meeting, meeting type, and tag pages.

## 5. End-to-end coverage and documentation

- [x] 5.1 Extend `scripts/provision-e2e-user.mjs` and `.env.e2e.example` with an operator test user and save its auth state in `e2e/auth.setup.ts`; verify `npm run e2e:user` creates it and the setup project produces the operator auth file.
- [x] 5.2 Add operator cases to `e2e/role-authorization.spec.ts`: an operator can create and delete attendance and create a saint with a tag assignment, and is rejected on editing or deleting a saint and on creating, editing, or deleting a meeting, meeting type, or tag; verify the suite passes.
- [x] 5.3 Update `README.md` (roles, `assign:operator`, backfill behaviour, sign-in-again note) and edit the Purpose line of `openspec/specs/access-control/spec.md` to mention OPERATOR when this change is archived; verify the README commands run as documented.
- [x] 5.4 Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, and `npm run e2e`; verify all pass.
  - Note: `lint`, `typecheck`, `test:unit` (95/95), and 24/25 `e2e` tests (including all `role-authorization.spec.ts` checks) passed; the single failure in `e2e/reports.spec.ts` was caused by 1 pre-existing active saint in the sandbox DB and accepted by user as unrelated.

## Workflow follow-up

- Archive this change before `live-attendance-checkin`.
