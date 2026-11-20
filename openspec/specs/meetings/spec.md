# meetings Specification

## Purpose

Records dated church meetings, each classified by exactly one active meeting type.

## Requirements

### Requirement: Create a meeting

The system SHALL allow an ADMIN to create a meeting with a required meeting type and a required date, plus optional notes and an attendance mode of named or headcount. The attendance mode SHALL default to named. The selected type SHALL be active at the time the meeting is created or edited.

#### Scenario: Create a meeting

- **WHEN** an ADMIN selects an active meeting type, provides a date, and saves
- **THEN** the system creates the meeting with the named attendance mode and lists it with its type and date

#### Scenario: Create a headcount meeting

- **WHEN** an ADMIN selects the headcount attendance mode while creating a meeting and saves
- **THEN** the system creates the meeting with the headcount attendance mode

#### Scenario: Missing type or date is rejected

- **WHEN** an ADMIN submits a meeting without a type or without a date
- **THEN** the system rejects the submission and identifies the missing field

#### Scenario: Retired type cannot be selected

- **WHEN** an ADMIN attempts to create or edit a meeting using a retired meeting type
- **THEN** the system rejects the change

### Requirement: Browse meetings

The system SHALL list meetings in reverse chronological order (most recent date first) by default, SHALL allow toggling the date sort order between most recent first (descending) and oldest first (ascending), and SHALL allow filtering by meeting type and by a date range. Sorting SHALL compose with active filters.

#### Scenario: Default meeting list

- **WHEN** a user opens the meetings page
- **THEN** the system shows meetings ordered from most recent to oldest date, with type, date, and attendance status

#### Scenario: Toggle meeting date sort to oldest first and back

- **WHEN** a user activates the Date column sort control on the meetings page
- **THEN** the system reorders the displayed meetings from oldest to most recent date, and activating it again restores most recent to oldest order

#### Scenario: Date sort composes with active filters

- **WHEN** a user filters meetings by meeting type or date range and toggles the Date column sort order
- **THEN** the system shows only meetings matching every selected filter ordered in the selected date direction, and preserves the sort direction when filters change

#### Scenario: Filter by type and date

- **WHEN** a user selects a meeting type, a start date, or an end date
- **THEN** the system shows only meetings matching every selected filter

### Requirement: View a meeting

The system SHALL show a meeting's type, date, notes, attendance mode, and attendance summary. For a named meeting it SHALL show the list of saints recorded present. For a headcount meeting it SHALL show the confirmed number of brothers, sisters, and total, and no saint list.

#### Scenario: Open a recorded meeting

- **WHEN** a user opens a named meeting that has recorded attendance
- **THEN** the system displays the meeting details and every saint recorded present

#### Scenario: Open an unrecorded meeting

- **WHEN** a user opens a meeting with no recorded attendance
- **THEN** the system displays the meeting details and marks attendance as not recorded

#### Scenario: Open a headcount meeting

- **WHEN** a user opens a headcount meeting with a confirmed headcount
- **THEN** the system displays the meeting details with the number of brothers, the number of sisters, and the total, and shows no saint list

### Requirement: Edit a meeting

The system SHALL allow an ADMIN to change a meeting's type, date, and notes, applying the same validation as creation. The system SHALL allow an ADMIN to change a meeting's attendance mode only while nothing is recorded for that meeting.

#### Scenario: Change the meeting date

- **WHEN** an ADMIN edits a meeting's date
- **THEN** the system stores the new date and reflects it in listings and reports

#### Scenario: Change mode of an empty meeting

- **WHEN** an ADMIN changes the attendance mode of a meeting that has no saints marked present and no confirmed headcount
- **THEN** the system stores the new attendance mode

#### Scenario: Change mode of a recorded meeting is rejected

- **WHEN** an ADMIN changes the attendance mode of a meeting that has saints marked present or a confirmed headcount
- **THEN** the system rejects the change and explains that the recorded attendance must be cleared first

### Requirement: Delete a meeting

The system SHALL allow an ADMIN to delete a meeting after explicit confirmation, and deletion SHALL also remove that meeting's attendance records and its confirmed headcount.

#### Scenario: Confirmed deletion removes attendance

- **WHEN** an ADMIN confirms deletion of a meeting that has attendance
- **THEN** the system removes the meeting and its attendance records and excludes both from reports

#### Scenario: Confirmed deletion removes headcount

- **WHEN** an ADMIN confirms deletion of a headcount meeting that has a confirmed headcount
- **THEN** the system removes the meeting and its headcount and excludes both from reports

#### Scenario: Cancelled deletion preserves the meeting

- **WHEN** an ADMIN starts deleting a meeting but cancels the confirmation
- **THEN** the system removes nothing
