# Design

## Context

`Saint` has first/last name, optional username, email, phone, an `isActive` flag, and tag links. Business rules live in `saintRepository` behind a `SaintStore` port with an in-memory fake for unit tests; form validation lives in a zod schema (`saintInputSchema`). The directory list filters client-side via `filterSaints`/`matchesSaintQuery` and by tags. Saints already exist in deployed data, and there is no in-app bulk editor.

## Goals / Non-Goals

**Goals:**
- A reliable per-saint gender that downstream counters and reports can aggregate.
- No broken reads of existing saints and no forced data migration.
- A path for administrators to find and fix saints without a gender.

**Non-Goals:**
- Attendance counters or reports using gender (later changes).
- Bulk editing, CSV import, or guessing gender from names.
- Any gender values beyond brother and sister.

## Decisions

**Enum field named `gender` with values `MALE` and `FEMALE`, labelled Brother and Sister in the UI.** The stored value is neutral and stable; the church-specific wording is presentation only. Alternative: store `BROTHER`/`SISTER` directly. Rejected to keep the data model conventional and let labels change without a migration.

**Optional at the data layer, required by the application.** A required field on a model with existing rows would make reads of old records fail. The Amplify field stays optional; the zod schema and the repository both require it for create and for edits (the repository enforces it too, because business rules there are the single source of truth and unit-tested). Archive/restore (`setActive`) do not touch gender and do not require it.

**Why not tags.** Tags can be renamed, recoloured, and deleted by an ADMIN; a report breakdown cannot depend on that. A dedicated field cannot be removed accidentally.

**Legacy saints surface as "Not specified".** The domain maps a missing value to an explicit `null`. The directory gets a gender filter with a **Not specified** option so administrators can work through legacy records, and the edit dialog forces a choice when saving such a saint.

**Shared counting helper.** Add a pure `countByGender(saints)` in the saints domain returning `{ brothers, sisters, notSpecified }`. The check-in counter and the reports will reuse it, so the rule is defined and unit-tested once.

**Gender is read live, not snapshotted.** Later attendance counts derive from each saint's current gender, so correcting a wrong gender corrects past reports. Alternative: copy gender onto each attendance row at check-in. Rejected for now: it freezes mistakes and adds a write-time dependency.

## Risks / Trade-offs

- [Existing e2e tests create saints through the UI and will fail without a gender] → update the saint form helper in the e2e suite; tests that create saints through raw GraphQL keep working because the field is optional at the API.
- [Legacy saints stay "Not specified" until an admin edits them, so early counts show a not-specified bucket] → the filter makes them easy to find; the counters in later changes show the bucket instead of hiding it.
- [Editing a legacy saint now forces a gender choice, which may surprise an admin changing only a phone number] → the validation message states why; this is intentional pressure to backfill.
- [Gender is personal data] → it is visible to all signed-in roles like other saint fields; no new access rules are introduced.
