# Spec Delta

## ADDED Requirements

### Requirement: Browse and sort tags

The system SHALL list all tags ordered ascending by tag name (ignoring letter case) by default and SHALL allow toggling the tag name sort order between ascending and descending.

#### Scenario: Default ascending tag sort

- **WHEN** a user opens the tags page
- **THEN** the system displays all tags ordered ascending (A to Z) by tag name, ignoring letter case

#### Scenario: Toggle tag sort to descending and back

- **WHEN** a user activates the Tag column sort control on the tags page
- **THEN** the system reorders the displayed tags descending (Z to A) by tag name, and activating it again restores ascending (A to Z) order
