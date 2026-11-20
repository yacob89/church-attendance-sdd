# Proposal

## Why

Attendance is recorded today in a modal that lists every active saint as a flat, unsearchable list and saves the whole selection at once with one request per saint. That does not work for meetings of up to 500 people, loses data when two people record the same meeting (the last full-set save silently erases the other's marks), and can lose everything on a refresh. Check-ins happen live at the door on phones and tablets over 4G, so recording must be fast, forgiving, and reliably saved.

## What Changes

- Replace the attendance modal with a **dedicated check-in page** for each meeting, designed for phones and tablets first.
- The page keeps a **sticky search field and live counter** at the top. Search is **fuzzy** (tolerates misspellings, name order, and accents).
- Tapping anywhere on a saint's row marks them present (green, with a check icon); tapping again unmarks. Rows never move when tapped.
- The live counter shows the present total with the **brothers / sisters / not-specified** breakdown.
- **Every tap saves on its own** (no Save button). Each row shows whether its change is pending or confirmed, and the header shows how many changes are unsaved.
- **Draft safety**: marks are stored on the device first and delivered with retries, so refreshing, locking the phone, or a brief 4G drop does not lose them.
- **Multiple operators** can check in the same meeting at once; marks merge, appear on other devices in near real time, and duplicates cannot occur.
- **Quick-add visitor**: when a search finds no one, an operator can create a saint (name, brother/sister, optional tags) and mark them present immediately. This requires a connection.
- A review filter (All / Present / Not marked) supports checking the list after the meeting.
- Attendance data loads **completely** regardless of volume (the current unpaginated queries return at most one page).
- A meeting counts as **recorded when at least one saint is marked present**; the recorded/zero-present Save concept is removed.
- ADMIN and OPERATOR can record attendance; VIEWER cannot.

Not in scope: headcount-only meetings and gender reporting (separate change), offline-first operation without an initial connection, undo history, pre-ticking expected attendees.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `attendance-recording`: recording becomes per-tap and autosaved on a dedicated page; updating a record is un-marking; one-record-per-saint holds under concurrent writers; recorded status is derived from marks; new requirements cover the check-in page, fuzzy search, row toggling, live counter, sync status, draft safety, concurrent operators, quick-add visitor, review filter, and complete data loading.

## Impact

- New check-in page and route under `src/features/attendance`; the attendance dialog and Save flow are removed; the meeting detail page links to the check-in page.
- `src/features/attendance` repository/store reworked to per-saint writes using the `meetingId` index with pagination; saint listing paginates; report and meeting repositories stop using unpaginated attendance queries.
- New local outbox, sync worker, and realtime subscription logic; a fuzzy-search dependency.
- `amplify/data/resource.ts`: attendance identity rule to guarantee one record per saint per meeting.
- E2E: the attendance suite is rewritten for the new page, including offline/reload and two-operator scenarios.
- Depends on `add-saint-gender` (counter breakdown, quick-add gender) and `add-operator-role` (operator access).
