# Tasks

## 1. Data model and domain

- [x] 1.1 Add an optional `gender` enum (`MALE`, `FEMALE`) to `Saint` in `amplify/data/resource.ts`; verify `npm run typecheck` passes and the generated client exposes the field as optional.
- [x] 1.2 In `src/features/saints/domain/saint.ts`, add the gender type and Brother/Sister labels, extend `SaintRecord` with `gender` (`null` when missing), and require gender in `saintInputSchema`; verify unit tests cover missing, valid, and invalid gender.
- [x] 1.3 Add a pure `countByGender(saints)` returning `{ brothers, sisters, notSpecified }` and extend `filterSaints` with a gender filter (brother, sister, not specified); verify unit tests cover each filter value and the counts, including an empty list.

## 2. Store and repository

- [x] 2.1 Map `gender` in `saintStore.ts` (row to `SaintBase`/`SaintRecord`, create and update payloads), treating a missing value as `null`; verify the store mapping through repository tests.
- [x] 2.2 In `saintRepository.ts`, require gender on create and on update (including editing a saint that has none) while leaving `setActive` archive/restore untouched; verify `saintRepository.test.ts` covers create without gender rejected, legacy saint edit requires a gender, change of gender stored, and archiving a legacy saint succeeds.

## 3. Directory interface

- [x] 3.1 Add a required Brother/Sister choice to `SaintFormDialog` for create and edit, showing the validation message when missing; verify by creating and editing a saint in the dev app, and confirm the legacy-edit message appears for a saint without a gender.
- [x] 3.2 Add a gender filter (All, Brothers, Sisters, Not specified) to `SaintsPage` and show each saint's gender in the list and on `SaintDetailPage`; verify in the dev app that each filter returns the expected saints and legacy saints read "Not specified".

## 4. End-to-end coverage and documentation

- [x] 4.1 Update the e2e saint-creation helpers and `saints.spec.ts` to choose a gender; verify `npm run e2e -- saints.spec.ts` passes.
- [x] 4.2 Add e2e scenarios for filtering by gender and for editing a legacy saint (created through raw GraphQL without gender) forcing a gender choice; verify they pass.
- [x] 4.3 Note the gender field and the "Not specified" backfill workflow in `README.md`; verify the text matches the delivered behaviour.
- [x] 4.4 Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, and `npm run e2e`; verify all pass.

## Workflow follow-up

- Archive this change before `live-attendance-checkin` and `headcount-attendance-mode`, which depend on it.
