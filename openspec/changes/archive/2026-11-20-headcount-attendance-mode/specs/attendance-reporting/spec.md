# Spec Delta

## MODIFIED Requirements

### Requirement: Per-meeting attendance report

The system SHALL present, for a selected meeting, the number of brothers, the number of sisters, and the total attendance. For a named meeting it SHALL also list the saints recorded present, count saints whose gender is not specified, state the count of active saints, and give the attendance percentage, which SHALL be the present count divided by the count of active saints at the time the report is generated, rounded to one decimal place, or not applicable when there are no active saints. For a headcount meeting it SHALL show the confirmed numbers, SHALL NOT list saints, and SHALL show the percentage as not applicable.

#### Scenario: Recorded meeting report

- **WHEN** a user opens the report for a named meeting with recorded attendance
- **THEN** the system shows every saint present, the brothers, sisters, and not-specified counts, the total, the active saint count, and the attendance percentage

#### Scenario: Headcount meeting report

- **WHEN** a user opens the report for a headcount meeting with a confirmed headcount
- **THEN** the system shows the number of brothers, the number of sisters, and the total, with no saint list and the percentage marked not applicable

#### Scenario: No active saints

- **WHEN** a user opens a report for a named meeting while no saints are active
- **THEN** the system shows the present count and marks the percentage as not applicable

#### Scenario: Unrecorded meeting is excluded from aggregates

- **WHEN** a meeting has no recorded attendance
- **THEN** the system marks it as not recorded and excludes it from attendance percentage aggregates

#### Scenario: Headcount meeting is excluded from percentage aggregates

- **WHEN** percentage aggregates are calculated for a period that includes headcount meetings
- **THEN** the system excludes the headcount meetings from the percentage calculation

### Requirement: Attendance trend over time

The system SHALL present attendance over time for the selected meeting type and date range, showing for each recorded meeting its date, total, number of brothers, number of sisters, and whether it is a named or headcount meeting.

#### Scenario: Trend across meetings

- **WHEN** a user views the trend for a date range containing several recorded meetings
- **THEN** the system shows each meeting's date, total, brothers, and sisters in chronological order

#### Scenario: Trend includes headcount meetings

- **WHEN** the date range contains a recorded headcount meeting
- **THEN** the system shows that meeting's total and its brothers and sisters, identified as a headcount meeting

#### Scenario: No recorded meetings in range

- **WHEN** a user selects a date range with no recorded meetings
- **THEN** the system shows an empty state indicating that no recorded meetings match
