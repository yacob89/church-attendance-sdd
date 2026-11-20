# Tasks

## 1. UI and test tooling foundation

- [x] 1.1 Install Tailwind CSS v4 and `@tailwindcss/vite`, add the plugin and `@/*` alias to `vite.config.ts` and the TypeScript path mapping, replace `src/index.css` with the Tailwind import plus shadcn theme tokens, and initialize shadcn for Vite; verify `components.json` and `src/lib/utils.ts` exist and `npm run build` succeeds.
- [x] 1.2 Add the shadcn components used by the feature pages (button, input, label, textarea, select, table, dialog, alert-dialog, form, badge, card, tabs, skeleton, sonner, and a date input); verify every component file exists and the build still succeeds.
- [x] 1.3 Add `@tanstack/react-query`, `react-hook-form`, `zod`, `@hookform/resolvers`, `date-fns`, and the Vitest/Testing Library/jsdom dev dependencies with compatible versions for Vite 8 and React 19; verify installation succeeds and note any `--legacy-peer-deps` requirement in the README.
- [x] 1.4 Add a Vitest configuration for jsdom and React plus a shared test setup file, and add `test:unit` to `package.json`; verify `npm run test:unit -- --passWithNoTests` and `npm run typecheck` pass.

## 2. Backend roles and attendance schema

- [x] 2.1 Declare `ADMIN` and `VIEWER` groups in `amplify/auth/resource.ts`; deploy with `npm run sandbox:once`; verify `aws cognito-idp list-groups --user-pool-id <id> --profile personal --region us-east-1` lists both groups.
- [x] 2.2 Add `MeetingType`, `Meeting`, `Saint`, `Tag`, `SaintTag`, and `Attendance` to `amplify/data/resource.ts` with the fields, relationships, unique keys, secondary indexes, and per-model authorization rules from the design; deploy and verify the generated types include all six models and `npm run typecheck` passes.
- [x] 2.3 Add `scripts/assign-admin.mjs` for promoting a real user and refactor `scripts/provision-e2e-user.mjs` to create or reset one admin and one viewer and add each to the matching Cognito group; verify provisioning both users and checking `aws cognito-idp admin-list-groups-for-user` returns the expected group for each.
- [x] 2.4 Document role bootstrapping, the sign-out/sign-in requirement after promotion, and the two E2E users in `README.md`; verify the documented commands run verbatim against the sandbox.

## 3. Shared application infrastructure

- [x] 3.1 Add role constants, a `useRole()` hook that derives ADMIN/VIEWER from the session's group claim with TanStack Query caching, and a `<Can>` wrapper; unit-test admin, viewer, missing-group, and session-error cases and verify `npm run test:unit` passes.
- [x] 3.2 Add the Amplify data client wrapper, a typed `RepositoryError`, and an `unwrap` helper that converts `{ data, errors }` responses; unit-test success and error mapping and verify the tests pass.
- [x] 3.3 Add the `QueryClientProvider` and app-level providers around the authenticated shell; verify the app renders and `npx playwright test e2e/02-dashboard.spec.ts` passes.
- [x] 3.4 Add routes and navigation for saints, tags, meeting types, meetings, and reports while keeping `/dashboard` and `/settings`; replace the hand-written shell CSS with the Tailwind/shadcn layout and update affected E2E selectors; verify `npm run typecheck` and `npx playwright test e2e/02-dashboard.spec.ts e2e/03-navigation.spec.ts` pass.
- [x] 3.5 Add the dev-only `window.__e2e` bridge exposing the current access token and GraphQL endpoint behind `import.meta.env.DEV`; verify it exists in the dev server and `grep` finds no `__e2e` in `dist` after `npm run build`.

## 4. E2E role infrastructure

- [x] 4.1 Update `e2e/support/test-user.ts` and `.env.e2e.example` for admin and viewer credentials, and update `e2e/auth.setup.ts` to sign in both users and write `playwright/.auth/admin.json` and `playwright/.auth/viewer.json`; verify both files are created by the setup project.
- [x] 4.2 Point the default Playwright storage state at the admin file and update `e2e` scripts to provision both users; verify `npm run e2e` runs the existing suite with the admin session.
- [x] 4.3 Add `e2e/role-authorization.spec.ts` that sends a valid mutation as an admin (control) and the same mutation as a viewer, asserting the viewer receives an authorization error and creates no record; verify the spec passes and that the admin control mutation succeeds.
- [x] 4.4 Update `e2e/support/auth.ts` for role-aware sign-in where needed; verify `npx playwright test e2e/01-anonymous.spec.ts e2e/04-sign-out.spec.ts` still passes.

## 5. Saint tags

- [x] 5.1 Implement tag validation (required name, case-insensitive `nameKey`, optional color) and the `TagRepository` interface plus Amplify implementation, including link-first deletion; unit-test valid creation, duplicate conflict, rename propagation key updates, and deletion with fake clients, then verify `npm run test:unit` passes.
- [x] 5.2 Build the `/tags` page with TanStack Query hooks, a shadcn table, and create/edit/delete dialogs; gate every mutation behind `<Can>`; verify the page renders for an admin and the build passes.
- [x] 5.3 Add `e2e/tags.spec.ts` covering admin create, rename, recolor, and delete, plus a viewer fixture created through an admin browser context that shows no create, edit, or delete controls; verify the spec passes.

## 6. Saints

- [x] 6.1 Implement saint validation, search, and the `SaintRepository` interface plus Amplify implementation, including archive/restore and the delete guard that consults attendance; unit-test validation, search filtering, archive effects, delete-allowed, and delete-blocked cases and verify the tests pass.
- [x] 6.2 Build the saints list and detail pages with text and tag filters, tag assignment/removal, and archive, restore, and delete flows; gate mutations behind `<Can>`; verify the pages render and the build passes.
- [x] 6.3 Add `e2e/saints.spec.ts` covering admin create, edit, search, tag filtering, archive/restore, and delete, plus viewer read-only behavior with a fixture created through an admin browser context; verify the spec passes.

## 7. Meeting types

- [x] 7.1 Implement meeting type validation, case-insensitive uniqueness, and the `MeetingTypeRepository` with retire/reactivate and a delete guard that consults meetings; unit-test duplicate names, retire effects, delete-allowed, and delete-blocked cases and verify the tests pass.
- [x] 7.2 Build the `/meeting-types` page with create/edit, retire/reactivate, and delete flows; gate mutations behind `<Can>`; verify the page renders and the build passes.
- [x] 7.3 Add `e2e/meeting-types.spec.ts` covering admin create, rename, retire, reactivate, and guarded delete, plus viewer read-only behavior; verify the spec passes.

## 8. Meetings

- [x] 8.1 Implement meeting validation (active type, required date), list filters, and the `MeetingRepository` with cascade deletion of attendance; unit-test missing fields, retired-type rejection, filter predicates, and delete ordering with fake clients, then verify the tests pass.
- [x] 8.2 Build the meetings list and detail pages, create/edit dialogs, and confirmed delete; show typed meeting information and a not-recorded marker; gate mutations behind `<Can>`; verify the pages render and the build passes.
- [x] 8.3 Add `e2e/meetings.spec.ts` covering admin create, filter by type and date, edit, and confirmed delete, plus viewer read-only behavior; verify the spec passes.

## 9. Attendance recording

- [x] 9.1 Implement the attendance domain and `AttendanceRepository` with a stable `pairKey`, set-replacement semantics, `attendanceRecordedAt` updates, and active-only selection; unit-test empty records, idempotent repeated saves, add/remove diffs, and archived-saint filtering, then verify the tests pass.
- [x] 9.2 Build the attendance editor on the meeting detail page with active saints, tag display, save, and reopen; show the recorded/not-recorded status and present count to every role; gate editing behind `<Can>`; verify the page renders for admin and viewer and the build passes.
- [x] 9.3 Add `e2e/attendance.spec.ts` covering recording a set, editing it, recording zero present, viewing a since-archived saint in history, and a viewer seeing no editing controls; verify the spec passes.
- [x] 9.4 Add E2E coverage that a saint with attendance cannot be deleted and a meeting type with a meeting cannot be deleted, and that the UI offers archive/retire instead; verify both guards pass.
- [x] 9.5 Verify the meetings list and detail show the difference between never-recorded and recorded-with-zero throughout the UI, and that present counts update after edits; assert this in `e2e/attendance.spec.ts`.

## 10. Reports

- [x] 10.1 Implement report domain functions for attendance percentage (one decimal, not-applicable when the active roster is empty), active-saint counting, chronological trend rows, and per-saint totals; unit-test rounding, exclusion of unrecorded meetings, empty ranges, and zero-attendance saints, then verify the tests pass.
- [x] 10.2 Implement report queries that combine meetings, attendance, saints, and types with type and date-range filters; unit-test the pure selectors against fake data and verify the tests pass.
- [x] 10.3 Build the `/reports` page with meeting detail, trend, per-saint history, filters, and empty states; keep the page read-only for both roles; verify the page renders and the build passes.
- [x] 10.4 Add `e2e/reports.spec.ts` covering the per-meeting report, type and date filters, trend ordering, per-saint history, unrecorded exclusion, and viewer access; verify the spec passes.

## 11. Integration verification

- [x] 11.1 Run `npm run typecheck` and `npm run lint` and resolve every failure.
- [x] 11.2 Run `npm run test:unit` and confirm every unit test passes.
- [x] 11.3 Run `npm run build` and confirm the production bundle contains no `__e2e` bridge and includes the compiled Tailwind styles.
- [x] 11.4 Run `npm run e2e` against the deployed sandbox and confirm the full suite passes with both admin and viewer roles.
- [x] 11.5 Walk the primary flow end to end as an admin (create type → tag → saint → meeting → attendance → report) and repeat the read-only walk as a viewer; record the observed results.

## Workflow follow-up

- Archive the change after implementation, tests, and review are complete.
