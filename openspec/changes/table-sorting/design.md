# Design

## Context

See `proposal.md` for motivation and scope. Currently, `SaintsPage`, `TagsPage`, `MeetingTypesPage`, and `MeetingsPage` each render a shadcn `<Table>` (`src/components/ui/table.tsx`) over full lists fetched via TanStack Query hooks (`useSaints`, `useTags`, `useMeetingTypes`, `useMeetings`). Filtering on `SaintsPage` (`filterSaints`) and `MeetingsPage` (`filterMeetings`) is already performed client-side in pure domain helpers using component-local React state.

Existing default ordering is inconsistent across layers:
- `saintRepository.ts` sorts saints by `lastName`, then `firstName`, even though `SaintsPage` displays `saintFullName(saint)` (`First Last`) in the `Name` column.
- `tagStore.ts` and `meetingTypeStore.ts` sort by `left.name.localeCompare(right.name)` without explicit case-insensitive collation options, and `TagRepository` / `MeetingTypeRepository` rely implicitly on store ordering.
- `meetingRepository.ts` sorts by `right.date.localeCompare(left.date)` with no deterministic tie-breaker when multiple meetings occur on the same date.
- None of the four tables have interactive column sort controls or `aria-sort` semantics.

## Goals / Non-Goals

**Goals:**
- Provide one reusable, accessible sortable column header component (`SortableTableHead`) for consistent UX and keyboard/screen-reader behavior across all four tables.
- Implement pure, non-mutating, deterministic client-side sort functions in each feature's domain module (`saint.ts`, `tag.ts`, `meetingType.ts`, `meeting.ts`).
- Ensure sorting works identically for all authenticated roles (`ADMIN`, `OPERATOR`, `VIEWER`) and composes cleanly with existing filters on `SaintsPage` and `MeetingsPage`.

**Non-Goals:**
- Sorting by columns other than `Name` (Saints, Meeting Types), `Tag` (Tags), and `Date` (Meetings).
- Multi-column sorting or a third "unsorted" toggle state.
- Persisting sort direction in URL query parameters or `localStorage`.
- Adding `@tanstack/react-table` or modifying Amplify GraphQL schemas/queries.

## Decisions

### 1. Shared `SortableTableHead` component in `src/components/ui/`

Introduce `src/components/ui/sortable-table-head.tsx` exporting `SortDirection` (`'asc' | 'desc'`), `toggleSortDirection`, and `SortableTableHead`:
- Wraps `<TableHead>` with `aria-sort={direction === 'asc' ? 'ascending' : 'descending'}`.
- Renders a native `<button type="button">` inside the `<th>` displaying the column label and a `lucide-react` indicator icon (`ArrowUp` when `'asc'`, `ArrowDown` when `'desc'`, marked `aria-hidden="true"`).
- Uses an accessible label / visual alignment consistent with existing `<TableHead>` styling (subtle hover state, focus-visible ring, no layout shift).
- **Rationale**: Follows WAI-ARIA Authoring Practices for sortable table headers, works seamlessly with keyboard navigation (`Tab`, `Enter`, `Space`) and Playwright/Testing Library queries (`getByRole('columnheader', ...)` / `getByRole('button', ...)`), and avoids duplicating header markup across four pages.
- **Alternative considered**: Introducing `@tanstack/react-table` — rejected as unnecessary dependency and abstraction overhead for four single-column 2-state toggle tables.

### 2. Pure, deterministic domain sort helpers

Keep sorting logic in pure domain functions (matching `filterSaints` and `filterMeetings`) that return a new sorted array without mutating the input:
- **Shared case-insensitive comparator**: Use a shared `Intl.Collator(undefined, { sensitivity: 'base' })` (or helper in `src/shared/lib/sort.ts` alongside `SortDirection` if preferred; keeping `SortDirection` and `compareTextInsensitive` in a tiny shared helper avoids duplication).
- **`sortSaints(saints, direction = 'asc')`** in `src/features/saints/domain/saint.ts`:
  - Compares `saintFullName(left)` vs `saintFullName(right)` case-insensitively.
  - Tie-breaks by exact `saintFullName` comparison, then `id` comparison, multiplied by direction (`1` for `'asc'`, `-1` for `'desc'`) on the primary key and stable tie-breaking by `id` ascending.
- **`sortTags(tags, direction = 'asc')`** in `src/features/tags/domain/tag.ts`:
  - Compares `left.name` vs `right.name` case-insensitively; tie-breaks by `id`.
- **`sortMeetingTypes(meetingTypes, direction = 'asc')`** in `src/features/meeting-types/domain/meetingType.ts`:
  - Compares `left.name` vs `right.name` case-insensitively; tie-breaks by `id`.
- **`sortMeetings(meetings, direction = 'desc')`** in `src/features/meetings/domain/meeting.ts`:
  - Compares ISO `YYYY-MM-DD` `date` strings lexicographically (`left.date.localeCompare(right.date)` * direction multiplier; `'desc'` places most recent date first).
  - For meetings sharing the same date, tie-breaks deterministically by `meetingTypeName ?? ''` ascending (case-insensitive) and then `id` ascending.
- **Rationale**: Page components remain thin and declarative (`sortSaints(filterSaints(...), sortDirection)`), domain sort behavior is trivially unit-testable, and page unit tests with mocked hooks don't depend on store-level sorting.
- **Alternative considered**: Sorting inside repository/store only — rejected because users toggle direction interactively at runtime without refetching, and mocked hook tests would miss ordering bugs.

### 3. Preserve repository compatibility while updating `meetingRepository.list()` tie-breaking

- Leave `saintRepository.list()` ordering untouched (`lastName`, `firstName`) so other consumers (such as `CheckInPage` or existing repository expectations) are not unexpectedly altered; `SaintsPage` applies `sortSaints(..., sortDirection)` explicitly to render `First Last` order.
- Update `meetingRepository.list()` to delegate to `sortMeetings(..., 'desc')` so both repository callers and `MeetingsPage` share identical reverse-chronological ordering with deterministic same-date tie-breaking.

### 4. Local React state and filter composition

- Each page maintains `const [sortDirection, setSortDirection] = useState<SortDirection>(...)`:
  - `SaintsPage`, `TagsPage`, `MeetingTypesPage`: default `'asc'`
  - `MeetingsPage`: default `'desc'` (most recent first)
- Clicking the sortable column header toggles `'asc' ↔ 'desc'` (2-state toggle).
- On `SaintsPage` and `MeetingsPage`, `Clear filters` resets only filter state and preserves the user's selected `sortDirection`.
- **Rationale**: Mirrors existing client-side filter state (`query`, `selectedGender`, `selectedTagIds`, `typeFilter`, `from`, `to`) and keeps interactions predictable when clearing filters.

## Risks / Trade-offs

- **[Default order change on SaintsPage]** `SaintsPage` currently renders saints in repository order (`lastName`, `firstName`) and will now default to `First Last` ascending → Intentional per specification; existing E2E specs query rows by `data-testid="saint-row-${name}"` rather than DOM index, so existing tests remain unaffected.
- **[Locale-dependent collation]** `Intl.Collator(undefined, { sensitivity: 'base' })` uses the runtime's default locale, which can differ for accented characters across environments → Acceptable for standard congregation names; tests use ASCII inputs and `id` tie-breakers guarantee deterministic ordering.
- **[Empty-state rendering]** When a table has zero rows (or zero matching filtered rows), the pages render an empty-state `<Card>` instead of `<Table>` → Preserved as-is; `sortDirection` state persists in the page component when filters are cleared or new records are added.
