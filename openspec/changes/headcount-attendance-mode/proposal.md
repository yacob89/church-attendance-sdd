# Proposal

## Why

Occasionally a meeting is large and mostly made up of people who are not in the directory, so recording names is impractical. The church still needs an attendance figure, counted by hand, and it wants every meeting reported with the same brothers/sisters breakdown so named and headcount meetings are not confused.

## What Changes

- Each meeting has an **attendance mode**: **Named** (default) or **Headcount**. An ADMIN chooses it when creating a meeting; it is an opt-in, per-meeting choice.
- A Headcount meeting records **two numbers only**: brothers and sisters, with the total derived. No saints are recorded for it.
- The check-in page for a Headcount meeting shows two number fields and a **Confirm** button. What is typed is kept as a local draft until confirmed; confirming saves the numbers. The last confirmation wins and shows who confirmed it and when.
- ADMIN and OPERATOR can confirm a headcount.
- The mode can only be changed while nothing is recorded for the meeting, so recorded data is never orphaned.
- Meeting detail, meeting status, and deletion handle both modes (deleting a meeting also removes its headcount).
- **Reports** show brothers, sisters, and total for every meeting. For Named meetings the figures come from the saints' genders (plus a not-specified bucket). For Headcount meetings they come from the confirmed numbers, with no saint list and no attendance percentage. Headcount meetings are excluded from percentage aggregates and appear in the trend by their total.

Not in scope: mixed named-plus-headcount meetings, per-gender percentages, a default mode per meeting type, and attendance percentages for headcount meetings.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `meetings`: create/edit a meeting with an attendance mode; view a meeting according to its mode; delete a meeting removes its headcount.
- `attendance-recording`: new requirements for headcount meetings (confirming brothers and sisters, local draft, last-confirmation-wins with attribution, no saints recorded, who may confirm, headcount recorded status).
- `attendance-reporting`: per-meeting report and trend present brothers, sisters, and total for both modes; headcount meetings have no saint list or percentage and are excluded from percentage aggregates.

## Impact

- `amplify/data/resource.ts`: `Meeting` gains an attendance mode; new `MeetingHeadcount` model (one row per meeting) writable by ADMIN and OPERATOR.
- Meetings feature (form, detail, delete, repository), attendance feature (headcount card and repository), reports feature (domain, repository, dialog, trend).
- E2E: headcount and mode scenarios; report scenarios updated.
- Depends on `add-saint-gender` (named breakdown), `add-operator-role` (operator confirm), and `live-attendance-checkin` (the check-in page that hosts the headcount card).
