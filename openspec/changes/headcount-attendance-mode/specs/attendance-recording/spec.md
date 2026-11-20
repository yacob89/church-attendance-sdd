# Spec Delta

## ADDED Requirements

### Requirement: Headcount meetings record brothers and sisters only

For a meeting in headcount mode, the system SHALL record two non-negative whole numbers, the number of brothers and the number of sisters, and SHALL derive the total from them. The system SHALL NOT record individual saints for a headcount meeting.

#### Scenario: Confirm a headcount

- **WHEN** an ADMIN or OPERATOR enters a number of brothers and a number of sisters for a headcount meeting and confirms
- **THEN** the system records both numbers and shows their sum as the total

#### Scenario: Invalid number is rejected

- **WHEN** a user enters a negative number, a decimal, or non-numeric text and confirms
- **THEN** the system rejects the confirmation and identifies the invalid field

#### Scenario: Saints cannot be marked on a headcount meeting

- **WHEN** a user opens the check-in page of a headcount meeting
- **THEN** the system shows the headcount entry and offers no saint list or saint marking

### Requirement: Headcount entry is confirmed explicitly and kept as a draft

The system SHALL keep what a user types into the headcount fields as a draft on the user's device until the user confirms, SHALL show the draft separately from the confirmed numbers, and SHALL NOT change the confirmed numbers until the user confirms.

#### Scenario: Edit without confirming

- **WHEN** a user changes the number of sisters but does not confirm
- **THEN** the confirmed numbers are unchanged and the page shows the entry as not yet confirmed

#### Scenario: Draft survives a reload

- **WHEN** a user reloads the check-in page with an unconfirmed headcount entry
- **THEN** the page restores the typed numbers as an unconfirmed draft

#### Scenario: Confirm is unavailable when nothing changed

- **WHEN** the typed numbers equal the confirmed numbers
- **THEN** the system shows that nothing needs confirming

### Requirement: Last headcount confirmation wins

The system SHALL accept headcount confirmations from several users for the same meeting, SHALL keep the most recent confirmation as the headcount, and SHALL show who confirmed it and when. Confirming SHALL set the numbers rather than add to them.

#### Scenario: Two operators confirm different numbers

- **WHEN** two users confirm different numbers for the same meeting
- **THEN** the meeting's headcount is the numbers of the later confirmation and shows that user and time

#### Scenario: Another user's confirmation appears

- **WHEN** one user confirms a headcount
- **THEN** another user's open check-in page for that meeting shows the new confirmed numbers

#### Scenario: Repeating a confirmation

- **WHEN** the same confirmation is submitted more than once
- **THEN** the meeting's headcount is unchanged by the repetition

### Requirement: Who may confirm a headcount

The system SHALL allow an ADMIN or OPERATOR to confirm a headcount and SHALL reject a headcount confirmation from a VIEWER, including requests sent directly to the data service.

#### Scenario: Operator confirms

- **WHEN** an OPERATOR confirms a headcount
- **THEN** the system records it

#### Scenario: Viewer is rejected

- **WHEN** a VIEWER attempts to confirm a headcount
- **THEN** the system rejects the request and leaves any existing headcount unchanged

### Requirement: Headcount meeting status is visible

The system SHALL mark a headcount meeting as recorded once a headcount has been confirmed and as not recorded before then, and SHALL show the total for a recorded headcount meeting.

#### Scenario: Unconfirmed headcount meeting

- **WHEN** a user views a headcount meeting with no confirmed headcount
- **THEN** the system labels it as not recorded

#### Scenario: Confirmed headcount meeting

- **WHEN** a user views a headcount meeting with a confirmed headcount
- **THEN** the system labels it as recorded and shows the total

#### Scenario: Confirmed zero is recorded

- **WHEN** a user confirms zero brothers and zero sisters
- **THEN** the system labels the meeting as recorded with a total of zero
