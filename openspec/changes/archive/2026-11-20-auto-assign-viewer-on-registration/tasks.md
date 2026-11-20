# Tasks

## 1. Registration trigger

- [x] 1.1 Add `@types/aws-lambda` to `devDependencies` (it is currently only transitive) and verify `npm install` completes and the type package resolves under `node_modules/@types/aws-lambda`.
- [x] 1.2 Create `amplify/auth/post-confirmation/resource.ts` with `defineFunction({ name: 'post-confirmation', entry: './handler.ts', resourceGroupName: 'auth' })` and verify `npx tsc -p amplify/tsconfig.json --noEmit` passes.
- [x] 1.3 Implement `amplify/auth/post-confirmation/handler.ts`: return immediately unless `triggerSource === 'PostConfirmation_ConfirmSignUp'`; call `AdminListGroupsForUser`; skip when `ADMIN` or `VIEWER` is present; otherwise call `AdminAddUserToGroup` with `VIEWER`; catch SDK errors, log `{ userPoolId, userName, triggerSource, error }`, and return the event so confirmation still succeeds. Verify with the unit tests in 1.5.
- [x] 1.4 Wire `triggers: { postConfirmation }` and `access: (allow) => [allow.resource(postConfirmation).to(['addUserToGroup', 'listGroupsForUser'])]` into `defineAuth` in `amplify/auth/resource.ts`; verify `npx tsc -p amplify/tsconfig.json --noEmit` passes.
- [x] 1.5 Extend `vitest.config.ts` to include `amplify/**/*.test.ts` and `scripts/**/*.test.mjs`, then add `amplify/auth/post-confirmation/handler.test.ts` (node environment) covering: sign-up source adds VIEWER; forgot-password source makes no SDK call; existing ADMIN/VIEWER skips the add; an SDK error is logged and the event is returned. Verify `npm run test:unit` passes.

## 2. Backfill

- [x] 2.1 Extend `scripts/lib/cognito-users.mjs` with a paginated user listing helper and a pure selection helper that decides whether a user with a given group list needs VIEWER; add `scripts/lib/cognito-users.test.mjs` covering groupless, VIEWER, ADMIN, and both-group users. Verify `npm run test:unit` passes.
- [x] 2.2 Add `scripts/backfill-viewer.mjs` that loads outputs via `loadAuthOutputs()`, lists all users, reports each action, adds VIEWER only where neither managed group exists, supports `--dry-run`, and prints an updated/skipped summary. Add `backfill:viewer` to `package.json` using the same `AWS_PROFILE=personal NODE_OPTIONS=--no-network-family-autoselection` wrapper as `assign:admin`. Verify `node --check scripts/backfill-viewer.mjs` and `npm run backfill:viewer -- --dry-run` both succeed against the sandbox.
- [x] 2.3 Document in `README.md` that self-registration now assigns VIEWER, that existing groupless users are repaired with `npm run backfill:viewer`, and that a backfilled user sees the group after signing in again. Verify every command shown in the new text exists in `package.json`.

## 3. Deployment and verification

- [x] 3.1 Deploy with `npm run sandbox:once`; verify `aws cognito-idp describe-user-pool --user-pool-id <id> --query 'UserPool.LambdaConfig.PostConfirmation'` returns the new function ARN.
- [x] 3.2 Run `npm run backfill:viewer` (no dry run) and verify a previously groupless user (for example `e2e-user@example.com`) now returns VIEWER from `aws cognito-idp admin-list-groups-for-user`, while the E2E admin and viewer accounts keep their existing single group.
- [x] 3.3 Register a fresh account through the app, confirm the email, and verify `aws cognito-idp admin-list-groups-for-user` lists VIEWER for that user; sign in and confirm the app treats them as a viewer.
- [x] 3.4 Run the regression suite: `npm run typecheck`, `npm run lint`, `npm run test:unit`, and `npx playwright test e2e/role-authorization.spec.ts`; confirm all pass.

## Workflow follow-up

- Archive the change after review and verification.
- Verify the archived spec reflects the new registration and backfill requirements.
