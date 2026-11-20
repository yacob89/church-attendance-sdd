# Design

## Context

Meetings have a type, date, notes, and a derived recorded status. Attendance is recorded per saint on a check-in page (from `live-attendance-checkin`) and saints carry a gender (from `add-saint-gender`); OPERATOR can write attendance (from `add-operator-role`). Reports compute everything client-side in `reports/domain/report.ts` from meetings, saints, and attendance rows (`ReportMeeting` carries `presentSaintIds`; the trend row carries `presentCount` and `percentage`). Meetings are mostly named with loyal members; a headcount meeting is an occasional large event with many unknown attendees, counted by hand.

## Goals / Non-Goals

**Goals:**
- A simple opt-in way to record only a brothers and sisters count.
- One consistent brothers / sisters / total shape in reports for every meeting.
- Reliable saving and safe concurrent use consistent with named check-in.

**Non-Goals:**
- Mixed meetings with both names and a headcount.
- A default mode on meeting types.
- Per-gender or headcount percentages.
- Increment-style counting (+1 buttons).

## Decisions

**Mode lives on the meeting, default Named.** Add an attendance mode (`NAMED` | `HEADCOUNT`) to `Meeting`. ADMIN chooses it at creation, and it is changeable only while nothing is recorded (no attendance rows, no headcount row). Rows already in the database have no value; the domain treats a missing mode as `NAMED` instead of requiring a migration. The rule is enforced in the meeting repository (ADMIN-only writes make races unlikely and acceptable). Alternative: a default mode on `MeetingType`. Rejected: headcount meetings are one-offs, so a type-level default adds a field and a concept for no benefit.

**Separate `MeetingHeadcount` model, one row per meeting.** Fields: meeting id (also the identifier, so there is at most one row per meeting), brothers, sisters, confirmed-by display name, confirmed-at. ADMIN and OPERATOR may create and update; reads follow the authenticated rule. A separate model is used instead of fields on `Meeting` because writing a field requires update rights on the whole meeting, and OPERATORs must not be able to edit meetings. Deleting a meeting also deletes its headcount row.

**Confirm sets absolute numbers (idempotent) and last confirmation wins.** Confirming performs an upsert of both numbers. A retry after a lost 4G response writes the same values, so it is harmless; two operators resolve to the later write. Attribution (user display name and timestamp) is shown beside the confirmed numbers and refreshed live through a subscription on the single row. Attribution is taken from the signed-in session on the client, so it is informational, not a security audit. Alternative: increments or per-device tallies summed. Rejected as more complex than needed; the team counts by hand and types totals.

**Draft kept locally until Confirm.** The two number fields hold a per-meeting draft in `localStorage` (restored on reload, shown as "not confirmed"), separate from the confirmed values. Confirm is disabled when the draft equals the confirmed numbers or is invalid. Inputs use a numeric keypad and accept whole numbers from zero. A confirmed zero is distinct from "never entered" (no row), so zero meetings can be recorded.

**Same check-in route, branching on mode.** `/meetings/:id/check-in` renders the headcount card for headcount meetings and the saint list for named meetings. No saint writes are possible in headcount mode: the page offers no list, and a headcount meeting's check-in code path never creates attendance rows.

**Reports normalise both modes into one counts shape.** Introduce a per-meeting `counts` of `{ brothers, sisters, notSpecified, total }`. For named meetings it comes from the present saints via `countByGender`; for headcount meetings it comes from the confirmed row (not-specified is 0). `ReportMeeting` gains `mode` and `counts`; the trend row's count becomes `counts.total` with brothers, sisters, and mode shown alongside. Percentage logic stays "present / active saints" for named meetings only; headcount meetings show not applicable and are filtered out of the percentage average. Report loading adds a paginated read of all headcount rows (at most one per meeting).

**Meeting listing, detail, and status.** The detail page branches on mode (saint list vs brothers/sisters/total). Recorded status for a headcount meeting is "a headcount has been confirmed"; the meeting list's count shows the total in both modes.

## Risks / Trade-offs

- [Switching mode after data exists could orphan names or numbers] → blocked while anything is recorded; ADMIN must clear first.
- [Last confirmation silently overwrites another operator's number] → attribution and live update make the change visible; accepted given manual counting and the user's wish for simplicity.
- [Editing the meeting mode races with an operator writing] → ADMIN-only edits and the empty-meeting rule make this rare; no locking is added.
- [Mixing named and headcount meetings in the trend can mislead] → the trend marks headcount meetings and shows brothers and sisters for all rows.
- [Existing meetings lack a mode value] → missing means named; no data migration.
- [Reports' unpaginated reads] → addressed by the paginated helper from `live-attendance-checkin`; this change adds only a small paginated read for headcount rows.
- [Attribution can be spoofed by a modified client] → documented as informational only.
