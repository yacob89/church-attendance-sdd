# Spec Delta

## MODIFIED Requirements

### Requirement: Browse and search saints

The system SHALL list saints ordered ascending by displayed full name (`First Last`, ignoring letter case) by default, SHALL allow toggling the name sort order between ascending and descending, and SHALL allow filtering by name, username, or email text, by one or more tags, and by gender (brother, sister, or not specified). Sorting SHALL compose with active filters.

#### Scenario: Default ascending name sort

- **WHEN** a user opens the saints page
- **THEN** the system displays saints ordered ascending (A to Z) by their displayed full name (`First Last`), ignoring letter case

#### Scenario: Toggle name sort to descending and back

- **WHEN** a user activates the Name column sort control on the saints page
- **THEN** the system reorders the displayed saints descending (Z to A) by displayed full name, and activating it again restores ascending (A to Z) order

#### Scenario: Sort composes with active filters

- **WHEN** a user applies a text search, tag filter, or gender filter and toggles the Name column sort order
- **THEN** the system shows only saints matching the active filters ordered in the selected sort direction, and preserves the sort direction when filters change

#### Scenario: Search by name

- **WHEN** a user enters text matching part of a saint's name, username, or email
- **THEN** the system shows only saints matching that text

#### Scenario: Filter by tag

- **WHEN** a user selects a tag filter
- **THEN** the system shows only saints assigned that tag

#### Scenario: Filter by gender

- **WHEN** a user selects the brother or sister gender filter
- **THEN** the system shows only saints of that gender

#### Scenario: Find saints without a gender

- **WHEN** a user selects the not-specified gender filter
- **THEN** the system shows only saints that have no gender set
