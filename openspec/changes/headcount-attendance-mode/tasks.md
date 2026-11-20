# Tasks

## 1. Data model

- [ ] 1.1 Add an attendance mode enum (`NAMED`, `HEADCOUNT`) field to `Meeting` and a `MeetingHeadcount` model (identifier is the meeting id; `brothers`, `sisters`, confirmed-by name, confirmed-at) with ADMIN full access, OPERATOR `create` and `update`, and authenticated read, in `amplify/data/resource.ts`; verify `npm run typecheck` passes and the sandbox schema deploys.

## 2. Meetings

- [ ] 2.1 Add the mode to the meeting domain (input schema default `NAMED`, record, a missing stored value read as `NAMED`) and to the meeting store and repository mapping; verify unit tests cover default, explicit headcount, and legacy meetings without a mode.
- [ ] 2.2 Enforce in `meetingRepository` that the mode changes only while the meeting has no attendance rows and no headcount row, and that deleting a meeting also deletes its headcount row; verify repository tests cover change of an empty meeting, rejected change of a recorded meeting in each mode, and deletion removing the headcount.
- [ ] 2.3 Add the attendance mode control (default Named) to `MeetingFormDialog` with the clear-first message when a change is rejected; verify in the dev app by creating a headcount meeting and attempting a mode change on a recorded one.

## 3. Headcount recording

- [ ] 3.1 Build the headcount repository and store: read the row, and confirm brothers and sisters as an upsert (create, and update when the row already exists), recording the confirming user and time; verify unit tests cover first confirm, replacing a value, repeated identical confirm, a create race falling back to update, and rejection of negative, decimal, and non-numeric values.
- [ ] 3.2 Build the local draft store (per meeting, in `localStorage`) and the live subscription on the single headcount row; verify unit tests cover draft restore after reload, draft cleared on confirm, and another user's confirmation updating the confirmed values without touching the draft.
- [ ] 3.3 Add the headcount card to the check-in page for headcount meetings: two numeric-keypad fields, a Confirm button disabled when nothing changed or input is invalid, confirmed values with who and when, and a clear unconfirmed state; verify component tests cover each state and that no saint list or marking appears.
- [ ] 3.4 Update the meeting detail page and meeting list to show brothers, sisters, total, and recorded status for headcount meetings and the existing view for named meetings; verify component tests cover both modes and the viewer role.

## 4. Reports

- [ ] 4.1 Add the per-meeting counts shape (`brothers`, `sisters`, `notSpecified`, `total`) to the report domain, deriving it from present saints via `countByGender` for named meetings and from the confirmed row for headcount meetings; verify unit tests cover both modes, an unrecorded headcount meeting, and saints without a gender.
- [ ] 4.2 Make percentages not applicable for headcount meetings and exclude them from percentage aggregates, and show brothers, sisters, total, and mode in the trend; verify unit tests cover aggregates with a mix of named, headcount, and unrecorded meetings.
- [ ] 4.3 Load all headcount rows (paginated) in `reportRepository` and update `MeetingReportDialog` and the trend table to show the new figures, with no saint list for headcount meetings; verify component tests and a manual check in the dev app.

## 5. End-to-end coverage and documentation

- [ ] 5.1 Add e2e scenarios: create a headcount meeting, enter numbers, confirm, reload to see the draft restored and the confirmed values kept, and confirm as an operator; verify they pass.
- [ ] 5.2 Add e2e scenarios for a viewer's headcount write being rejected through GraphQL, mode change blocked after recording, deleting a headcount meeting removing its headcount, and last confirmation winning across two contexts; verify they pass.
- [ ] 5.3 Update `e2e/reports.spec.ts` to cover brothers, sisters, and total for named and headcount meetings and the percentage exclusion; verify it passes.
- [ ] 5.4 Document headcount meetings and the report breakdown in `README.md`; verify the documented behaviour matches the delivered app.
- [ ] 5.5 Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`, and `npm run e2e`; verify all pass.

## Workflow follow-up

- Archive this change last, after `add-saint-gender`, `add-operator-role`, and `live-attendance-checkin`.
