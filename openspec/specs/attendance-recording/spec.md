# attendance-recording Specification

## Purpose

Captures which saints attended a given church meeting and allows that record to be corrected later.

## Requirements

### Requirement: Record attendance for a meeting

The system SHALL allow an ADMIN to record attendance by selecting any number of active saints as present for a meeting and saving the selection.

#### Scenario: Save a present set

- **WHEN** an ADMIN selects several active saints for a meeting and saves
- **THEN** the system records each selected saint as present for that meeting

#### Scenario: Record an empty meeting

- **WHEN** an ADMIN saves attendance for a meeting with no saints selected
- **THEN** the system records the meeting as recorded with zero present

#### Scenario: Viewer cannot record attendance

- **WHEN** a VIEWER attempts to save attendance
- **THEN** the system rejects the write and leaves any existing record unchanged

### Requirement: Update a recorded attendance set

The system SHALL allow an ADMIN to reopen a recorded meeting, change the present set, and save the replacement set.

#### Scenario: Add a saint to an existing record

- **WHEN** an ADMIN adds a saint to a meeting that already has recorded attendance and saves
- **THEN** the system includes that saint as present without disturbing the other present saints

#### Scenario: Remove a saint from an existing record

- **WHEN** an ADMIN removes a saint from a recorded meeting and saves
- **THEN** the system no longer counts that saint as present for that meeting

### Requirement: One attendance record per saint per meeting

The system SHALL store at most one attendance state for each saint and meeting pair.

#### Scenario: Repeated saves do not duplicate

- **WHEN** attendance for the same meeting is saved more than once with the same saint selected
- **THEN** the system keeps a single record for that saint and meeting

### Requirement: Only active saints are newly selectable

The attendance selector SHALL offer only active saints. Archived saints SHALL remain visible in attendance already recorded for past meetings but SHALL NOT be added to new records.

#### Scenario: Archived saint is absent from the selector

- **WHEN** an ADMIN opens the attendance selector for a meeting
- **THEN** archived saints are not offered for selection

#### Scenario: Archived saint remains in history

- **WHEN** a user views a past meeting whose attendance includes a since-archived saint
- **THEN** the system still displays that saint as present

### Requirement: Attendance status is visible

The system SHALL mark each meeting as recorded or not recorded and SHALL show the present count for recorded meetings.

#### Scenario: Unrecorded meeting is identified

- **WHEN** a user views a meeting with no attendance saved
- **THEN** the system labels it as not recorded

#### Scenario: Recorded meeting shows a count

- **WHEN** a user views a recorded meeting
- **THEN** the system displays the number of saints recorded present
