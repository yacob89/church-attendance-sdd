# Proposal

## Why

The Saints, Tags, Meeting Types, and Meetings listing tables currently have no interactive sort controls—users cannot reverse or control row ordering, and the Saints table is ordered by last name in the repository even though the Name column displays `First Last`. Adding consistent table sorting across these four pages makes it faster to scan directories and review meetings in either chronological direction.

## What Changes

- **Saints table (`SaintsPage`)**: Add interactive ascending/descending sorting on the `Name` column using the displayed full name (`First Last`, case-insensitive), defaulting to ascending (`A → Z`), while composing cleanly with existing search, gender, and tag filters.
- **Tags table (`TagsPage`)**: Add interactive ascending/descending sorting on the `Tag` column by tag name (case-insensitive), defaulting to ascending (`A → Z`).
- **Meeting Types table (`MeetingTypesPage`)**: Add interactive ascending/descending sorting on the `Name` column by meeting type name (case-insensitive), defaulting to ascending (`A → Z`).
- **Meetings table (`MeetingsPage`)**: Default to most recent meeting date first (descending) with a deterministic tie-breaker for same-date meetings, and add interactive toggling on the `Date` column between most-recent-first (descending) and oldest-first (ascending), composing cleanly with existing meeting type and date range filters.
- **Reusable sortable table header**: Introduce a small shared UI helper/component for accessible sortable column headers (`aria-sort` on `<th>`, clickable header button with direction indicator) used consistently across all four tables.

## Capabilities

### New Capabilities

<!-- None: this change extends browsing behavior of existing domain capabilities. -->

### Modified Capabilities

- `saint-directory`: Add ascending/descending sorting by displayed full name (`First Last`, case-insensitive, defaulting to ascending) to saint browsing.
- `saint-tags`: Add browsing and ascending/descending sorting of the tag list by tag name (case-insensitive, defaulting to ascending).
- `meeting-types`: Add ascending/descending sorting by meeting type name (case-insensitive, defaulting to ascending) to meeting type browsing.
- `meetings`: Allow toggling meeting list ordering on the `Date` column between most recent first (default, descending) and oldest first (ascending).

## Impact

- **UI / Components**: New shared sortable table header helper under `src/components/ui/` (or `src/shared/ui/`), plus updates to `src/features/saints/pages/SaintsPage.tsx`, `src/features/tags/pages/TagsPage.tsx`, `src/features/meeting-types/pages/MeetingTypesPage.tsx`, and `src/features/meetings/pages/MeetingsPage.tsx`.
- **Domain helpers**: Add pure, deterministic client-side sort functions in `src/features/saints/domain/saint.ts`, `src/features/tags/domain/tag.ts`, `src/features/meeting-types/domain/meetingType.ts`, and `src/features/meetings/domain/meeting.ts` (and align default ordering where appropriate).
- **Backend / Schema**: No GraphQL schema, Amplify backend, or authorization changes required; sorting is performed client-side over the loaded lists and is available to all authenticated roles (`ADMIN`, `OPERATOR`, `VIEWER`).
- **Tests**: Add unit tests for domain sort helpers and page-level sorting interactions, plus Playwright E2E coverage verifying sorting across Saints, Tags, Meeting Types, and Meetings.
