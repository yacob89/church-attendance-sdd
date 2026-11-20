# attendance-recording Specification

## Purpose

Captures which saints attended a given church meeting and allows that record to be corrected later.

## Requirements

### Requirement: Update a recorded attendance set

The system SHALL allow an ADMIN or OPERATOR to change the recorded attendance of a meeting at any time by marking additional saints present or by unmarking saints who were marked present.

#### Scenario: Add a saint to an existing record

- **WHEN** an ADMIN or OPERATOR marks another saint present on a meeting that already has recorded attendance
- **THEN** the system includes that saint as present without disturbing the other present saints

#### Scenario: Remove a saint from an existing record

- **WHEN** an ADMIN or OPERATOR unmarks a saint who was marked present
- **THEN** the system no longer counts that saint as present for that meeting

### Requirement: One attendance record per saint per meeting

The system SHALL store at most one attendance state for each saint and meeting pair, including when the same mark is submitted more than once or by several users at the same time.

#### Scenario: Repeated saves do not duplicate

- **WHEN** the same saint is marked present for the same meeting more than once
- **THEN** the system keeps a single record for that saint and meeting

#### Scenario: Concurrent marks do not duplicate

- **WHEN** two users mark the same saint present for the same meeting at the same time
- **THEN** the system keeps a single record for that saint and meeting

#### Scenario: Retry after a lost response

- **WHEN** a mark is submitted again because the response to the first submission was never received
- **THEN** the system keeps a single record and the retry succeeds

### Requirement: Only active saints are newly selectable

The attendance selector SHALL offer only active saints. Archived saints SHALL remain visible in attendance already recorded for past meetings but SHALL NOT be added to new records.

#### Scenario: Archived saint is absent from the selector

- **WHEN** an ADMIN opens the attendance selector for a meeting
- **THEN** archived saints are not offered for selection

#### Scenario: Archived saint remains in history

- **WHEN** a user views a past meeting whose attendance includes a since-archived saint
- **THEN** the system still displays that saint as present

### Requirement: Attendance status is visible

The system SHALL mark a meeting as recorded when at least one saint is recorded present, SHALL mark it as not recorded otherwise, and SHALL show the present count for recorded meetings.

#### Scenario: Unrecorded meeting is identified

- **WHEN** a user views a meeting with no saint marked present
- **THEN** the system labels it as not recorded

#### Scenario: Recorded meeting shows a count

- **WHEN** a user views a meeting with saints marked present
- **THEN** the system labels it as recorded and displays the number of saints recorded present

#### Scenario: Unmarking everyone

- **WHEN** every saint is unmarked from a previously recorded meeting
- **THEN** the system labels the meeting as not recorded

### Requirement: Record attendance by marking saints

The system SHALL allow an ADMIN or OPERATOR to record attendance for a meeting by marking individual active saints as present on a dedicated check-in page. Each mark SHALL be saved on its own, without a separate save action.

#### Scenario: Mark a saint present

- **WHEN** an ADMIN or OPERATOR marks an active saint as present
- **THEN** the system records that saint as present for that meeting

#### Scenario: Mark several saints

- **WHEN** an ADMIN or OPERATOR marks several saints one after another
- **THEN** the system records every marked saint as present for that meeting

#### Scenario: Viewer cannot record attendance

- **WHEN** a VIEWER attempts to mark a saint present
- **THEN** the system rejects the write and leaves any existing record unchanged

### Requirement: Dedicated check-in page

The system SHALL provide a check-in page for each meeting, reachable from the meeting, that is usable on phones and tablets and keeps the search field and the live counter visible while the list scrolls. The page SHALL be available to ADMIN and OPERATOR users only.

#### Scenario: Open the check-in page

- **WHEN** an ADMIN or OPERATOR opens the check-in page for a meeting
- **THEN** the system shows the search field, the live counter, and the list of active saints

#### Scenario: Header stays visible while scrolling

- **WHEN** a user scrolls the saint list on the check-in page
- **THEN** the search field and live counter remain visible at the top

#### Scenario: Viewer has no check-in page

- **WHEN** a VIEWER opens the check-in page address
- **THEN** the system does not offer any attendance-recording control

### Requirement: Fuzzy search on the check-in page

The system SHALL filter the saint list as the user types and SHALL match names despite misspellings, differences in letter case or accents, and either name order.

#### Scenario: Misspelled name still matches

- **WHEN** a user types a name with a small spelling error
- **THEN** the system lists the saint whose name is closest to the text

#### Scenario: Reversed name order matches

- **WHEN** a user types the last name before the first name
- **THEN** the system lists the matching saint

#### Scenario: No match

- **WHEN** the typed text matches no saint
- **THEN** the system shows an empty result and offers to add a new saint

### Requirement: Whole-row marking

The system SHALL let the user mark or unmark a saint by tapping anywhere on the saint's row. A marked row SHALL be shown in a distinct color together with a check icon and an accessible pressed state. Rows SHALL NOT move or disappear when tapped.

#### Scenario: Tap to mark

- **WHEN** a user taps an unmarked row
- **THEN** the row is shown as marked with a color and a check icon

#### Scenario: Tap to unmark

- **WHEN** a user taps a marked row
- **THEN** the row is shown as unmarked

#### Scenario: Row position is stable

- **WHEN** a user taps a row while a search or filter is active
- **THEN** the row keeps its position in the list

### Requirement: Live attendance counter

The system SHALL show, at all times on the check-in page, the number of saints currently marked present together with the number of brothers, sisters, and saints whose gender is not specified.

#### Scenario: Counter updates on mark

- **WHEN** a user marks a brother present
- **THEN** the total and the brothers count each increase by one

#### Scenario: Counter shows not-specified saints

- **WHEN** a saint without a gender is marked present
- **THEN** the total and the not-specified count each increase by one

### Requirement: Marks are saved automatically with visible status

The system SHALL save every mark and unmark automatically, SHALL show for each row whether the change is pending or confirmed by the server, and SHALL show the number of changes not yet saved.

#### Scenario: Pending then confirmed

- **WHEN** a user marks a saint present
- **THEN** the row shows a pending state until the server confirms the change and then shows a confirmed state

#### Scenario: Unsaved count

- **WHEN** one or more changes have not yet been confirmed by the server
- **THEN** the page shows how many changes are unsaved

#### Scenario: Failed save is visible

- **WHEN** a change cannot be saved
- **THEN** the page keeps the change, indicates that it is not saved, and continues retrying

### Requirement: Marks survive interruptions

The system SHALL keep marks the user has made but not yet delivered, and SHALL deliver them when the connection returns, including after the page is reloaded or the device is locked and unlocked.

#### Scenario: Connection drops mid check-in

- **WHEN** the connection is lost after a user has marked several saints
- **THEN** the page keeps those marks and delivers them to the server when the connection returns

#### Scenario: Reload with unsaved marks

- **WHEN** a user reloads the check-in page while marks are still unsaved
- **THEN** the page restores those marks and delivers them to the server

#### Scenario: Sign-out with unsaved marks

- **WHEN** a user attempts to sign out while marks are unsaved
- **THEN** the system warns that unsaved marks exist and does not discard them without confirmation

### Requirement: Several operators can check in the same meeting

The system SHALL allow several users to record attendance for the same meeting at the same time, SHALL merge their marks, and SHALL show marks made by others on every open check-in page without a manual refresh.

#### Scenario: Marks from two operators merge

- **WHEN** two operators each mark different saints present for the same meeting
- **THEN** the meeting ends with both operators' saints recorded present

#### Scenario: Other operator's mark appears

- **WHEN** one operator marks a saint present
- **THEN** another operator's open check-in page shows that saint as marked

#### Scenario: Page recovers after sleep

- **WHEN** a check-in page becomes active again after the device was asleep or switched networks
- **THEN** the page reloads the meeting's attendance and shows marks made while it was inactive

### Requirement: Add a visitor from the check-in page

The system SHALL allow an ADMIN or OPERATOR to create a new saint from the check-in page by entering a first name, a last name, and brother or sister, with optional tags, and SHALL mark that saint present. Adding a visitor SHALL require a connection.

#### Scenario: Add a visitor

- **WHEN** an operator adds a visitor with a name and gender
- **THEN** the system creates the saint, marks that saint present, and updates the counter

#### Scenario: Add a visitor while offline

- **WHEN** an operator attempts to add a visitor while there is no connection
- **THEN** the system reports that the visitor could not be added and creates nothing

#### Scenario: Similar existing saint is shown

- **WHEN** an operator starts adding a visitor whose name closely matches an existing saint
- **THEN** the system shows the similar saints before the new saint is created

### Requirement: Review attendance by marked status

The system SHALL let the user view the check-in list as all active saints, only saints marked present, or only saints not marked.

#### Scenario: Show only present saints

- **WHEN** a user selects the present view
- **THEN** the list shows only saints marked present

#### Scenario: Show saints not yet marked

- **WHEN** a user selects the not-marked view
- **THEN** the list shows only active saints not marked present

### Requirement: Attendance data loads completely

The system SHALL show every active saint and every attendance record for a meeting, however many there are, including more than one hundred.

#### Scenario: Large saint directory

- **WHEN** the directory holds more than one hundred active saints and a user opens the check-in page
- **THEN** every active saint is available to search and mark

#### Scenario: Large meeting

- **WHEN** a meeting has more than one hundred saints marked present
- **THEN** the check-in page, the meeting view, and the counter include all of them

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
