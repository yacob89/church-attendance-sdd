# Spec Delta

## MODIFIED Requirements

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

The system SHALL list saints and SHALL allow filtering by name, username, or email text, by one or more tags, and by gender (brother, sister, or not specified).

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

## ADDED Requirements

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
