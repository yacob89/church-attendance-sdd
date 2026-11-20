# attendance-reporting Specification

## Purpose

Gives every authenticated user visibility into attendance per meeting, over time, and per saint.

## Requirements

### Requirement: Per-meeting attendance report

The system SHALL present, for a selected meeting, the list of saints recorded present, the present count, the count of active saints, and the resulting attendance percentage. The percentage SHALL be the present count divided by the count of active saints at the time the report is generated, rounded to one decimal place, or shown as not applicable when there are no active saints.

#### Scenario: Recorded meeting report

- **WHEN** a user opens the report for a meeting with recorded attendance
- **THEN** the system shows every saint present, the present count, the active saint count, and the attendance percentage

#### Scenario: No active saints

- **WHEN** a user opens a report for a meeting while no saints are active
- **THEN** the system shows the present count and marks the percentage as not applicable

#### Scenario: Unrecorded meeting is excluded from aggregates

- **WHEN** a meeting has no recorded attendance
- **THEN** the system marks it as not recorded and excludes it from attendance percentage aggregates

### Requirement: Filter reports

The system SHALL allow reports to be filtered by meeting type and by a date range.

#### Scenario: Filter by meeting type

- **WHEN** a user selects a meeting type
- **THEN** every report section shows only meetings of that type

#### Scenario: Filter by date range

- **WHEN** a user selects a start date, an end date, or both
- **THEN** every report section shows only meetings within the selected range

### Requirement: Attendance trend over time

The system SHALL present attendance counts over time for the selected meeting type and date range.

#### Scenario: Trend across meetings

- **WHEN** a user views the trend for a date range containing several recorded meetings
- **THEN** the system shows each meeting's date and present count in chronological order

#### Scenario: No recorded meetings in range

- **WHEN** a user selects a date range with no recorded meetings
- **THEN** the system shows an empty state indicating that no recorded meetings match

### Requirement: Per-saint attendance history

The system SHALL present, for a selected saint, the meetings that saint attended and the total number of meetings attended within the selected filters.

#### Scenario: Saint attendance history

- **WHEN** a user opens the report for a saint
- **THEN** the system lists the meetings that saint attended and the total count within the active filters

#### Scenario: Saint with no attendance

- **WHEN** a user opens the report for a saint who has attended no meetings
- **THEN** the system shows a zero count and an empty state

### Requirement: Reports are read-only for every role

The system SHALL allow both ADMIN and VIEWER users to view all reports and SHALL NOT offer data-changing actions within reports.

#### Scenario: Viewer opens reports

- **WHEN** a VIEWER opens any report
- **THEN** the system displays the report without create, edit, or delete controls
