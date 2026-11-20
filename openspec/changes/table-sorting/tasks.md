# Tasks

## 1. Shared Sorting Primitives & UI Header

- [x] 1.1 Create `src/shared/lib/sort.ts` exporting `SortDirection` (`'asc' | 'desc'`), `toggleSortDirection`, and a case-insensitive text comparator (`compareTextInsensitive`), and verify unit tests in `src/shared/lib/sort.test.ts` pass via `npm run test:unit`.
- [x] 1.2 Create `src/components/ui/sortable-table-head.tsx` wrapping `TableHead` with `aria-sort`, a native `<button type="button">`, and `lucide-react` `ArrowUp`/`ArrowDown` indicators, and verify component unit tests in `src/components/ui/sortable-table-head.test.tsx` pass for ascending, descending, and click toggle behavior.

## 2. Saints Table Name Sorting

- [x] 2.1 Add pure, non-mutating `sortSaints(saints, direction = 'asc')` in `src/features/saints/domain/saint.ts` ordering by displayed full name (`First Last`, case-insensitive, with deterministic tie-breaking), and verify unit tests in `src/features/saints/api/saintRepository.test.ts` pass.
- [x] 2.2 Wire `SortableTableHead` and `sortDirection` state (default `'asc'`) onto the `Name` column in `src/features/saints/pages/SaintsPage.tsx` after `filterSaints` (preserving sort direction on `Clear filters`), and verify page unit tests in `src/features/saints/pages/SaintsPage.test.tsx` confirm default ascending order, descending toggle, and filter composition.

## 3. Tags Table Name Sorting

- [x] 3.1 Add pure, non-mutating `sortTags(tags, direction = 'asc')` in `src/features/tags/domain/tag.ts` ordering by tag name (case-insensitive, with deterministic tie-breaking), and verify unit tests in `src/features/tags/api/tagRepository.test.ts` pass.
- [x] 3.2 Wire `SortableTableHead` and `sortDirection` state (default `'asc'`) onto the `Tag` column in `src/features/tags/pages/TagsPage.tsx`, and verify page unit tests in `src/features/tags/pages/TagsPage.test.tsx` confirm default ascending order and ascending/descending toggle.

## 4. Meeting Types Table Name Sorting

- [x] 4.1 Add pure, non-mutating `sortMeetingTypes(meetingTypes, direction = 'asc')` in `src/features/meeting-types/domain/meetingType.ts` ordering by name (case-insensitive, with deterministic tie-breaking), and verify unit tests in `src/features/meeting-types/api/meetingTypeRepository.test.ts` pass.
- [x] 4.2 Wire `SortableTableHead` and `sortDirection` state (default `'asc'`) onto the `Name` column in `src/features/meeting-types/pages/MeetingTypesPage.tsx`, and verify page unit tests in `src/features/meeting-types/pages/MeetingTypesPage.test.tsx` confirm default ascending order and ascending/descending toggle.

## 5. Meetings Table Date Sorting

- [x] 5.1 Add pure, non-mutating `sortMeetings(meetings, direction = 'desc')` in `src/features/meetings/domain/meeting.ts` ordering by ISO `date` with deterministic same-date tie-breaking (`meetingTypeName` ascending, then `id`) and use it in `meetingRepository.list()`, verifying unit tests in `src/features/meetings/api/meetingRepository.test.ts` pass.
- [x] 5.2 Wire `SortableTableHead` and `sortDirection` state (default `'desc'`) onto the `Date` column in `src/features/meetings/pages/MeetingsPage.tsx` after `filterMeetings` (preserving sort direction on `Clear filters`), and verify page unit tests in `src/features/meetings/pages/MeetingsPage.test.tsx` confirm default most-recent-first order, oldest-first toggle, and filter composition.

## 6. Integration & End-to-End Verification

- [x] 6.1 Add Playwright E2E scenarios in `e2e/saints.spec.ts`, `e2e/tags.spec.ts`, `e2e/meeting-types.spec.ts`, and `e2e/meetings.spec.ts` covering default sort order and ascending/descending toggles across all four tables, and verify they pass via `npm run e2e` (when an Amplify sandbox / E2E environment is active) or `npx playwright test --list` for syntax/discovery validation.
- [x] 6.2 Run `npm run lint && npm run typecheck && npm run test:unit && npm run build` and confirm all checks pass cleanly.
