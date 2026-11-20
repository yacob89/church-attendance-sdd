# Spec Delta

## MODIFIED Requirements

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
