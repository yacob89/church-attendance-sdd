# meeting-types Specification

## Purpose

Defines the categories used to classify church meetings, such as Lord's Table, Prayer, and Youth meetings.

## Requirements

### Requirement: Create a meeting type

The system SHALL allow an ADMIN to create a meeting type with a required unique name, ignoring case, and an optional description.

#### Scenario: Create a meeting type

- **WHEN** an ADMIN creates a meeting type with a name that does not already exist
- **THEN** the system adds the type and makes it selectable for new meetings

#### Scenario: Duplicate type name is rejected

- **WHEN** an ADMIN creates or renames a meeting type to a name already used by another type, ignoring case
- **THEN** the system rejects the change and identifies the conflict

#### Scenario: Missing type name is rejected

- **WHEN** an ADMIN submits a meeting type without a name
- **THEN** the system rejects the submission and identifies the missing name

### Requirement: Browse and edit meeting types

The system SHALL list all meeting types with their status ordered ascending by name (ignoring letter case) by default, SHALL allow toggling the name sort order between ascending and descending, and SHALL allow an ADMIN to rename a type or change its description.

#### Scenario: List meeting types

- **WHEN** a user opens the meeting types page
- **THEN** the system displays every meeting type with its name, description, and active or retired status, ordered ascending (A to Z) by name ignoring letter case

#### Scenario: Toggle meeting type name sort to descending and back

- **WHEN** a user activates the Name column sort control on the meeting types page
- **THEN** the system reorders the displayed meeting types descending (Z to A) by name, and activating it again restores ascending (A to Z) order

#### Scenario: Rename a meeting type

- **WHEN** an ADMIN renames a type that is referenced by existing meetings
- **THEN** existing meetings display the new name

### Requirement: Retire and reactivate a meeting type

The system SHALL allow an ADMIN to retire a meeting type and later reactivate it. A retired type SHALL NOT be selectable for new or edited meetings, while meetings already recorded with that type SHALL keep it.

#### Scenario: Retired type is unavailable for new meetings

- **WHEN** an ADMIN retires a meeting type
- **THEN** the type no longer appears in the meeting type selector for new or edited meetings

#### Scenario: Existing meetings keep a retired type

- **WHEN** a user views a meeting whose type has been retired
- **THEN** the system still displays that meeting's type

#### Scenario: Reactivate a type

- **WHEN** an ADMIN reactivates a retired meeting type
- **THEN** the type becomes selectable for new meetings again

### Requirement: Delete an unused meeting type

The system SHALL allow an ADMIN to delete a meeting type only when no meetings reference it. When meetings reference the type, the system SHALL reject deletion and indicate that retiring is available.

#### Scenario: Delete an unused type

- **WHEN** an ADMIN deletes a meeting type with no meetings
- **THEN** the system permanently removes the type

#### Scenario: Delete a referenced type is rejected

- **WHEN** an ADMIN attempts to delete a meeting type used by at least one meeting
- **THEN** the system rejects the deletion, preserves the type and its meetings, and indicates that retiring is available
