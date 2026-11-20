# saint-directory Specification

## Purpose

Maintains the roster of church members, including their contact details and active or archived status.

## Requirements

### Requirement: Create a saint

The system SHALL allow an ADMIN to create a saint with a first name, a last name, and a gender (brother or sister), plus an optional username, email address, and phone number. The system SHALL reject a saint without both names or without a gender and SHALL reject a malformed email address.

#### Scenario: Valid saint is created

- **WHEN** an ADMIN submits a saint with a first name, last name, gender, and valid optional contact details
- **THEN** the system creates the saint and makes it available in the directory

#### Scenario: Missing name is rejected

- **WHEN** an ADMIN submits a saint without a first name or without a last name
- **THEN** the system rejects the submission and identifies the missing name

#### Scenario: Missing gender is rejected

- **WHEN** an ADMIN submits a new saint without choosing brother or sister
- **THEN** the system rejects the submission and identifies the missing gender

#### Scenario: Malformed email is rejected

- **WHEN** an ADMIN submits an email address that is not a valid address
- **THEN** the system rejects the submission and identifies the invalid email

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

### Requirement: Edit a saint

The system SHALL allow an ADMIN to change a saint's names, gender, and contact details, applying the same validation as creation. Saving an edit to a saint that has no gender SHALL require a gender to be chosen.

#### Scenario: Update contact details

- **WHEN** an ADMIN edits a saint's name, username, email, or phone
- **THEN** the system stores the new values and displays them throughout the application

#### Scenario: Change gender

- **WHEN** an ADMIN changes a saint's gender and saves
- **THEN** the system stores the new gender and displays it throughout the application

#### Scenario: Invalid edit is rejected

- **WHEN** an ADMIN clears a required name or enters a malformed email
- **THEN** the system rejects the change and preserves the previous values

#### Scenario: Legacy saint requires a gender on edit

- **WHEN** an ADMIN edits a saint that has no gender and saves without choosing one
- **THEN** the system rejects the submission and identifies the missing gender

### Requirement: Archive and restore a saint

The system SHALL allow an ADMIN to archive a saint and later restore that saint. Archived saints SHALL retain their attendance history but SHALL NOT be offered for new attendance recording.

#### Scenario: Archiving removes a saint from attendance selection

- **WHEN** an ADMIN archives a saint
- **THEN** that saint no longer appears as selectable for new attendance while remaining visible in past attendance

#### Scenario: Restoring makes a saint selectable again

- **WHEN** an ADMIN restores an archived saint
- **THEN** that saint becomes selectable for new attendance again

### Requirement: Delete a saint without history

The system SHALL allow an ADMIN to delete a saint that has no attendance records. The system SHALL reject deletion of a saint that has attendance history and SHALL offer archiving instead.

#### Scenario: Saint with no attendance is deleted

- **WHEN** an ADMIN deletes a saint that has no attendance records
- **THEN** the system permanently removes the saint from the directory

#### Scenario: Saint with attendance cannot be deleted

- **WHEN** an ADMIN attempts to delete a saint that has at least one attendance record
- **THEN** the system rejects the deletion, preserves the saint and history, and indicates that archiving is available

### Requirement: Saints created before gender existed remain usable

Saints without a gender SHALL remain fully usable and SHALL be displayed as not specified until an ADMIN sets a gender. The system SHALL NOT assume or guess a gender for them.

#### Scenario: Legacy saint is displayed

- **WHEN** a user views a saint that has no gender
- **THEN** the system shows the gender as not specified and all other saint data and actions are unaffected

#### Scenario: Archive a legacy saint without a gender

- **WHEN** an ADMIN archives or restores a saint that has no gender
- **THEN** the system performs the action without requiring a gender

### Requirement: Gender is visible wherever saints are shown

The system SHALL display a saint's gender (brother, sister, or not specified) in the saint listing and the saint detail view.

#### Scenario: Gender in the listing and detail

- **WHEN** a user views the saint listing or a saint's detail page
- **THEN** the system shows each saint's gender as brother, sister, or not specified
