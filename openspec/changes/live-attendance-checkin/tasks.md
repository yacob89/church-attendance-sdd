# Tasks

## 1. Data layer foundation

- [ ] 1.1 Run a short spike against the sandbox: create an `Attendance` with a client-supplied `id` of `meetingId#saintId`, create it again, and record the response and error type; update the "One row per saint per meeting" decision in `design.md` with the outcome and the chosen fallback if custom ids do not behave as assumed.
- [ ] 1.2 Add a shared paginated `listAll` helper in `src/shared/data` that follows `nextToken` until exhausted; verify unit tests cover one page, several pages, an error on a later page, and an empty result.
- [ ] 1.3 Make saint listing, `reportRepository`, and `meetingRepository` read through `listAll`, and read a meeting's attendance through the generated `meetingId` index query with `listAll` instead of a filtered scan; verify unit tests with a fake store returning more than 100 rows prove every saint and attendance row is returned.
- [ ] 1.4 Apply the attendance identity decision from 1.1 in `amplify/data/resource.ts` (including dropping `pairKey` use if custom ids work); verify `npm run typecheck` passes and the sandbox schema deploys.

## 2. Per-saint attendance repository

- [ ] 2.1 Replace set-based `save` in `attendanceRepository` with `mark(meetingId, saintId)` and `unmark(meetingId, saintId)`: create with the deterministic identity treating an already-exists error as success, and delete every row found for the pair; verify repository tests cover repeat marks, concurrent marks, unmark with duplicate rows, and unmark of an absent saint.
- [ ] 2.2 Make reads collapse rows by `saintId` and derive `recorded` and `presentCount` in `meetingRepository` from attendance rows (at least one row means recorded), removing `markRecorded` and `attendanceRecordedAt` usage; verify tests cover zero rows, one row, and unmarking the last saint returning the meeting to not recorded.

## 3. Outbox and sync

- [ ] 3.1 Implement the per-meeting desired-state outbox in `localStorage` (latest intent per saint) with synchronous write-before-display; verify unit tests cover write, overwrite (mark, unmark, mark), restore after reload, and corrupt or missing storage.
- [ ] 3.2 Implement the sync worker: flush on change, `online`, and `visibilitychange`, exponential backoff with a cap, concurrency of about four, reconcile to desired state, and drop an entry only after server confirmation when intent is unchanged; verify unit tests with a fake clock and store cover retry after failure, lost-response retry, burst replay concurrency, and an intent change during an in-flight request.
- [ ] 3.3 Implement effective state (server rows overlaid with the outbox) and per-row pending, confirmed, and failed status plus the unsaved count; verify unit tests cover every status transition.

## 4. Realtime and resync

- [ ] 4.1 Subscribe to attendance create and delete events for the open meeting and merge them into effective state; verify unit tests with a fake subscription show another operator's mark and unmark appearing.
- [ ] 4.2 Refetch the meeting's attendance through the indexed query on reconnect, on visibility change, and on a slow interval so missed events are recovered; verify unit tests cover a missed-event recovery.

## 5. Fuzzy search

- [ ] 5.1 Choose and add the fuzzy-search dependency (check its current documentation and bundle size first) and implement `searchSaints` over normalised names in both orders and username with accent and case folding; verify unit tests cover a misspelling, reversed name order, accents, partial input, ranking of close matches, and no match.

## 6. Check-in page

- [ ] 6.1 Add the `/meetings/:id/check-in` route gated to ADMIN and OPERATOR with `<Can role="OPERATOR">`, with a layout that works on phones and tablets and a sticky header; verify in the dev app at phone and tablet viewport sizes that the header stays fixed while the list scrolls with the keyboard open.
- [ ] 6.2 Build the saint rows with whole-row tap, a green marked state with a check icon, pending and confirmed indicators, `aria-pressed`, and stable row positions; verify component tests for toggling and a manual pass for tap target size and non-color state.
- [ ] 6.3 Build the live counter using `countByGender`, the sync status indicator with the unsaved count and escalation banner, and the All / Present / Not marked filter; verify component tests cover counts after marking, unmarking, and a saint without a gender.
- [ ] 6.4 Add the clear-search-after-tap setting (persisted) and the sign-out guard that warns and keeps the outbox when changes are unsaved, plus the `beforeunload` warning; verify tests cover the guard with and without unsaved changes.
- [ ] 6.5 Build the quick-add visitor dialog (names, brother or sister, optional tags, similar-saint list, online-only with a clear failure message) that creates the saint, updates the local saint cache, and marks the saint present; verify component and repository tests cover success, failure while offline, and similar-saint display.
- [ ] 6.6 Replace the attendance dialog on `MeetingDetailPage` with a link to the check-in page (read-only present list stays for all roles) and delete `AttendanceDialog`; verify the page renders correctly for admin, operator, and viewer and `npm run typecheck` finds no dangling references.

## 7. End-to-end coverage and documentation

- [ ] 7.1 Rewrite `e2e/attendance.spec.ts` for the new page: mark, unmark, recorded status, counter breakdown, archived saints absent, viewer has no check-in controls; verify the suite passes.
- [ ] 7.2 Add e2e scenarios using Playwright offline mode and reload (mark offline, reload, return online, all marks delivered exactly once) and two browser contexts (marks merge and appear live); verify they pass reliably.
- [ ] 7.3 Add an e2e scenario with more than 100 seeded saints and a large meeting confirming search, counter, and meeting view include all of them, and a phone-sized viewport run of the core flow; verify they pass.
- [ ] 7.4 Document the check-in page, sync behaviour, and operator workflow in `README.md`; verify the documented steps match the delivered behaviour.
- [ ] 7.5 Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`, and `npm run e2e`; verify all pass.

## Workflow follow-up

- Archive this change after `add-saint-gender` and `add-operator-role`, and before `headcount-attendance-mode`.
