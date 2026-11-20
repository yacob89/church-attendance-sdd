# Proposal

## Why

Saints have no recorded gender, so the church cannot report how many brothers and sisters attended a meeting. Upcoming work (live check-in and headcount-only meetings) needs one consistent brothers/sisters breakdown for every meeting, however it was recorded. A dedicated field is needed because tags are free-form and can be renamed or deleted, so they cannot back a reliable breakdown.

## What Changes

- Add a gender attribute to saints with two values presented as **Brother** and **Sister**.
- Require gender when an ADMIN creates a saint and when an ADMIN edits a saint.
- Existing saints have no gender; they remain fully usable and are shown as **Not specified** until an ADMIN sets one.
- The saint directory can be filtered by gender, including a **Not specified** filter so administrators can find and fix legacy records.
- Gender is shown in saint listings and the saint detail view.
- Provide a shared helper that counts brothers, sisters, and not-specified saints for any set of saints, to be reused by the check-in counter and the reports.

Not in scope: attendance counters, reports, headcount mode, and the OPERATOR role (separate changes).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `saint-directory`: saints gain a gender; create and edit require it; browse/search can filter by gender; legacy saints without a gender are displayed as not specified.

## Impact

- `amplify/data/resource.ts`: new optional `gender` field on `Saint` (optional at the data layer so existing rows stay readable).
- `src/features/saints`: domain schema, repository, store, form dialog, list page, detail page, and tests.
- E2E tests that create saints through the UI need a gender; tests that create saints through raw GraphQL keep working because the field is optional at the data layer.
- No dependency changes. No data migration; administrators backfill gender through the interface.
