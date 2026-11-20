# Design

## Context

Attendance today: `AttendanceDialog` lists all active saints with Present/Absent buttons and saves the whole set. `attendanceRepository.save` diffs the desired set against current rows and issues one sequential create/delete per saint, then stamps `Meeting.attendanceRecordedAt`. Observed problems that shape this design:
- The attendance and saint lists are read with `list()` and no `nextToken`; Amplify returns one page (default 100), so a 500-person directory or meeting is silently truncated. `reportRepository` and `meetingRepository` use the same pattern.
- `listForMeeting` uses `list({ filter })` (a filtered scan) even though `Attendance` already has `meetingId`, `saintId`, and `pairKey` secondary indexes.
- Save-the-whole-set is last-writer-wins, and the diff-then-create approach can create duplicate rows when two clients race.

Constraints: phones and tablets over 4G; up to ~500 attendees (usually 10-20); several volunteers per meeting; volunteers are OPERATORs (writes limited to attendance and saint/tag creation); data loss is the failure that matters most. The data layer is Amplify Gen 2 (AppSync + DynamoDB) with `@tanstack/react-query` on the client.

## Goals / Non-Goals

**Goals:**
- Each tap is durably saved; a mark that looked saved is never lost.
- Correct under multiple operators and retries (no duplicates, no lost marks).
- Fast to find and mark one person among 500 on a phone.
- Correct data loading at any volume.

**Non-Goals:**
- Headcount mode and gender reporting (separate change).
- Offline-first start (the page needs a connection to open; only brief drops are handled), service workers, or PWA install.
- Undo history, pre-ticking expected attendees, per-gender percentages.
- Removing `Meeting.attendanceRecordedAt` from the schema (left unused).

## Decisions

**Per-tap idempotent writes instead of save-the-set.** Each mark/unmark is one create or delete of a single `Attendance` row. Concurrent operators merge as a union; the only conflict is two people toggling the same saint in opposite directions, which resolves by arrival order and is visible live to both. Alternative: send the full set with optimistic concurrency. Rejected: a stale set would still erase others' marks and needs a conflict-resolution UI.

**One row per saint per meeting enforced by identity, not by checking first.** Spike outcome (confirmed against sandbox): `client.models.Attendance.create` accepts a client-supplied `id` of `meetingId#saintId` and persists it verbatim (`data.id === "${meetingId}#${saintId}"`). Creating a second row with the same `id` returns `{ data: null, errors: [{ errorType: "DynamoDB:ConditionalCheckFailedException", message: "The conditional request failed ..." }] }`, and `listAttendanceByMeetingId` returns the row with that custom `id`. Therefore we adopt the preferred design: use deterministic `id = meetingId#saintId`, treat `DynamoDB:ConditionalCheckFailedException` (already-exists) on create as success, and remove the redundant `pairKey` field and `pairKey` secondary index from `Attendance`. Independent of the identity check, **reads collapse rows by `saintId` and un-marking deletes every row for the pair**, so a stray duplicate (including any legacy row with a generated UUID `id`) can never inflate a count or make a saint impossible to unmark. This matters because a lost response on 4G followed by a retry is the main duplicate source.

**Query by index, paginate everything.** Add a shared `listAll` helper that follows `nextToken` until exhausted. Load saints with it. Read a meeting's attendance with the generated `meetingId` index query, not a filtered scan, via the same helper. The reports and meeting repositories adopt `listAll` so counts are correct above 100 rows. Index cost is negligible: each created row writes the base table plus each index, a fraction of a cent for a 500-person meeting, and indexed reads are cheaper than scans.

**Desired-state outbox on the device.** Mark changes are written first to a per-meeting `localStorage` entry holding `saintId -> present | absent` (the latest intent per saint), before the UI shows the change. A sync worker reconciles the server to that desired state: create if desired present and absent on server, delete if desired absent and present. Because it reconciles state rather than replaying taps, retries and tap sequences (mark, unmark, mark) are safe. `localStorage` is chosen over IndexedDB because the data is tiny (at most a few hundred ids) and synchronous writes keep the "saved locally before shown" guarantee simple.

**Sync worker behaviour.** Flush on every change, on `online`, on `visibilitychange` to visible, and on a backoff timer (exponential with cap). Limit concurrency to a small number (about 4) so a reconnect burst does not flood the API. An entry leaves the outbox only after the server confirms and the desired state still matches. Rows show pending (clock) or confirmed (check); the header shows `Saved`, `Saving N`, or `N unsaved` and escalates to a banner if entries stay pending beyond a threshold. A `beforeunload` warning helps on desktop; the reload-replay is the real safeguard on mobile. Sign-out is intercepted when the outbox is non-empty and never clears it silently.

**Realtime is a convenience; the indexed query is the truth.** Subscribe to Attendance create/delete for the meeting so other operators' marks appear quickly. Because websockets drop on sleep and network switches and missed events are not replayed, always refetch the meeting's attendance through the indexed query on reconnect, on visibility change, and on a slow interval. The displayed state is server rows overlaid with the local outbox.

**Counter is derived, not stored.** Effective present set = server rows overlaid with the outbox; the counter applies the saints domain `countByGender` helper (from `add-saint-gender`) to that set, showing brothers, sisters, and not-specified.

**Fuzzy search runs on the client.** All saints are already in memory (a few hundred small rows), and a round trip per keystroke over 4G is unacceptable. Use a small fuzzy-search library (Fuse.js is the leading candidate; confirm current API and bundle size when implementing) over normalised first name, last name, full name in both orders, and username, with accents and case folded and a tuned threshold. Results are ranked best-first but each row's position stays fixed once rendered for a given query, and tapping never reorders. By default the search box clears and keeps focus after a tap for fast door flow; this is a persisted setting because families may want to keep the text.

**Whole-row tap target with accessible state.** Rows are at least ~48px tall, use `aria-pressed`, and show state with both a green background and a check icon (never color alone). Sticky header holds search, counter, sync status, and the All/Present/Not-marked filter; it must stay compact on a phone with the keyboard open.

**Quick-add creates a real saint then marks them.** The dialog needs first name, last name, brother/sister, and optional tags. It shows existing close matches first (reusing the search ranking) to prevent duplicates. It is online-only: on failure it shows an error and creates nothing, avoiding an outbox dependency between saint creation and attendance. The new saint is inserted into the local cache immediately. The visitor tag is whatever tag administrators created; no tag is special-cased.

**Recorded status is derived.** A meeting is recorded when it has at least one attendance row. `meetingRepository` computes `recorded` and `presentCount` from rows (paginated), no longer from `attendanceRecordedAt`. Consequence: a meeting that was previously "recorded with zero present" now reads as not recorded. `markRecorded` and the Save flow are removed; the schema field is left in place unused to avoid a destructive schema change.

**Routing and permissions.** New route `/meetings/:id/check-in`, rendered for ADMIN and OPERATOR via `<Can role="OPERATOR">` (requires `add-operator-role`); viewers see only the read-only present list on the meeting detail page. The meeting detail page replaces the dialog button with a link to the check-in page, and keeps its read-only present list. `AttendanceDialog` is deleted.

## Risks / Trade-offs

- [Custom-id create may not behave as assumed] → the spike runs first and the read-side collapse plus delete-all-for-pair makes correctness independent of it; the fallbacks are listed above.
- [Safari/iOS can evict `localStorage` for sites unused for a long time] → outbox is only meant to live for minutes; the UI states clearly when changes are unsaved so people do not rely on it overnight.
- [Opposite toggles by two operators resolve by arrival order and can surprise] → live updates make the winner visible within moments; accepted as rare.
- [Operator delete rule can remove any attendance row] → inherent to group rules; the client only ever deletes rows for the open meeting.
- [Websocket subscriptions are unreliable on mobile] → never depended on for correctness; periodic and event-driven refetch covers gaps.
- [Fuzzy matching can rank the wrong person first among similar names] → the list shows several ranked results with tags, and tapping is one touch to correct.
- [Meetings recorded with zero present flip to not recorded] → accepted; documented in the spec; reports already treat unrecorded meetings as excluded.
- [E2E tests for offline, reload, and two operators need controlled network and a second signed-in context] → use Playwright offline mode and two browser contexts, with a stable fixture meeting.
