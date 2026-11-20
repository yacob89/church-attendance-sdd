# saint-tags Specification

## Purpose

Manages the reusable tag vocabulary and the assignment of multiple tags to individual saints.

## Requirements

### Requirement: Manage the tag vocabulary

The system SHALL allow an ADMIN to create, rename, recolor, and delete tags. Each tag SHALL have a required name and an optional color. Tag names SHALL be unique regardless of letter case.

#### Scenario: Create a tag

- **WHEN** an ADMIN creates a tag with a name that does not already exist
- **THEN** the system adds the tag to the vocabulary and makes it available for assignment

#### Scenario: Duplicate tag name is rejected

- **WHEN** an ADMIN creates or renames a tag to a name already used by another tag, ignoring case
- **THEN** the system rejects the change and identifies the conflict

#### Scenario: Tag rename propagates

- **WHEN** an ADMIN renames a tag
- **THEN** every saint assigned that tag displays the new name and color

### Requirement: Browse and sort tags

The system SHALL list all tags ordered ascending by tag name (ignoring letter case) by default and SHALL allow toggling the tag name sort order between ascending and descending.

#### Scenario: Default ascending tag sort

- **WHEN** a user opens the tags page
- **THEN** the system displays all tags ordered ascending (A to Z) by tag name, ignoring letter case

#### Scenario: Toggle tag sort to descending and back

- **WHEN** a user activates the Tag column sort control on the tags page
- **THEN** the system reorders the displayed tags descending (Z to A) by tag name, and activating it again restores ascending (A to Z) order

### Requirement: Assign multiple tags to a saint

The system SHALL allow an ADMIN to assign multiple tags to a saint and to remove individual assignments. A saint SHALL NOT have the same tag assigned more than once.

#### Scenario: Assign several tags

- **WHEN** an ADMIN selects multiple tags for a saint
- **THEN** the system associates every selected tag with that saint

#### Scenario: Remove one tag

- **WHEN** an ADMIN removes one tag from a saint that has several tags
- **THEN** the system removes only that assignment and leaves the other tags intact

#### Scenario: Duplicate assignment is prevented

- **WHEN** the same tag is assigned to a saint more than once
- **THEN** the system stores a single assignment

### Requirement: Deleting a tag removes only the assignments

The system SHALL allow an ADMIN to delete a tag. Deleting a tag SHALL remove it from every saint that carried it and SHALL NOT delete any saint.

#### Scenario: Delete an assigned tag

- **WHEN** an ADMIN deletes a tag that is assigned to several saints
- **THEN** the tag disappears from those saints and every saint record remains

### Requirement: Tags are visible wherever saints are shown

The system SHALL display a saint's assigned tags in saint listings, saint detail views, and attendance views.

#### Scenario: Tags appear on a saint

- **WHEN** a user views a saint with assigned tags
- **THEN** the system displays every assigned tag with its name and color
