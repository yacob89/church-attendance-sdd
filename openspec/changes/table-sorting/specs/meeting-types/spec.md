# Spec Delta

## MODIFIED Requirements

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
