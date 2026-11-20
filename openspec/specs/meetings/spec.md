# meetings Specification

## Purpose

Records dated church meetings, each classified by exactly one active meeting type.

## Requirements

### Requirement: Create a meeting

The system SHALL allow an ADMIN to create a meeting with a required meeting type and a required date, plus optional notes. The selected type SHALL be active at the time the meeting is created or edited.

#### Scenario: Create a meeting

- **WHEN** an ADMIN selects an active meeting type, provides a date, and saves
- **THEN** the system creates the meeting and lists it with its type and date

#### Scenario: Missing type or date is rejected

- **WHEN** an ADMIN submits a meeting without a type or without a date
- **THEN** the system rejects the submission and identifies the missing field

#### Scenario: Retired type cannot be selected

- **WHEN** an ADMIN attempts to create or edit a meeting using a retired meeting type
- **THEN** the system rejects the change

### Requirement: Browse meetings

The system SHALL list meetings in reverse chronological order and SHALL allow filtering by meeting type and by a date range.

#### Scenario: Default meeting list

- **WHEN** a user opens the meetings page
- **THEN** the system shows meetings ordered from most recent to oldest, with type, date, and attendance status

#### Scenario: Filter by type and date

- **WHEN** a user selects a meeting type, a start date, or an end date
- **THEN** the system shows only meetings matching every selected filter

### Requirement: View a meeting

The system SHALL show a meeting's type, date, notes, attendance summary, and the list of saints recorded present.

#### Scenario: Open a recorded meeting

- **WHEN** a user opens a meeting that has recorded attendance
- **THEN** the system displays the meeting details and every saint recorded present

#### Scenario: Open an unrecorded meeting

- **WHEN** a user opens a meeting with no recorded attendance
- **THEN** the system displays the meeting details and marks attendance as not recorded

### Requirement: Edit a meeting

The system SHALL allow an ADMIN to change a meeting's type, date, and notes, applying the same validation as creation.

#### Scenario: Change the meeting date

- **WHEN** an ADMIN edits a meeting's date
- **THEN** the system stores the new date and reflects it in listings and reports

### Requirement: Delete a meeting

The system SHALL allow an ADMIN to delete a meeting after explicit confirmation, and deletion SHALL also remove that meeting's attendance records.

#### Scenario: Confirmed deletion removes attendance

- **WHEN** an ADMIN confirms deletion of a meeting that has attendance
- **THEN** the system removes the meeting and its attendance records and excludes both from reports

#### Scenario: Cancelled deletion preserves the meeting

- **WHEN** an ADMIN starts deleting a meeting but cancels the confirmation
- **THEN** the system removes nothing
