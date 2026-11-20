# saint-directory Specification

## Purpose

Maintains the roster of church members, including their contact details and active or archived status.

## Requirements

### Requirement: Create a saint

The system SHALL allow an ADMIN to create a saint with a first name and last name, plus an optional username, email address, and phone number. The system SHALL reject a saint without both names and SHALL reject a malformed email address.

#### Scenario: Valid saint is created

- **WHEN** an ADMIN submits a saint with a first name, last name, and valid optional contact details
- **THEN** the system creates the saint and makes it available in the directory

#### Scenario: Missing name is rejected

- **WHEN** an ADMIN submits a saint without a first name or without a last name
- **THEN** the system rejects the submission and identifies the missing name

#### Scenario: Malformed email is rejected

- **WHEN** an ADMIN submits an email address that is not a valid address
- **THEN** the system rejects the submission and identifies the invalid email

### Requirement: Browse and search saints

The system SHALL list saints and SHALL allow filtering by name, username, or email text and by one or more tags.

#### Scenario: Search by name

- **WHEN** a user enters text matching part of a saint's name, username, or email
- **THEN** the system shows only saints matching that text

#### Scenario: Filter by tag

- **WHEN** a user selects a tag filter
- **THEN** the system shows only saints assigned that tag

### Requirement: Edit a saint

The system SHALL allow an ADMIN to change a saint's names and contact details, applying the same validation as creation.

#### Scenario: Update contact details

- **WHEN** an ADMIN edits a saint's name, username, email, or phone
- **THEN** the system stores the new values and displays them throughout the application

#### Scenario: Invalid edit is rejected

- **WHEN** an ADMIN clears a required name or enters a malformed email
- **THEN** the system rejects the change and preserves the previous values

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
