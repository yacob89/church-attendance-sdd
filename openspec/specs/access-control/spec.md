# access-control Specification

## Purpose

Defines the ADMIN, OPERATOR, and VIEWER roles and guarantees that write access is enforced by role while every authenticated user can read attendance data.

## Requirements

### Requirement: Authentication required for application access

The system SHALL require an authenticated session for every application page other than the sign-in experience.

#### Scenario: Unauthenticated visitor

- **WHEN** an unauthenticated visitor opens any application route
- **THEN** the system displays the sign-in experience and does not render attendance data

#### Scenario: Successful sign-in

- **WHEN** a user signs in with valid credentials
- **THEN** the system admits them to the application and exposes only the routes their role permits

### Requirement: Three effective roles

Every authenticated user SHALL have exactly one effective role: ADMIN, OPERATOR, or VIEWER. When a user belongs to several of these groups the highest role wins, in the order ADMIN, then OPERATOR, then VIEWER. A user without an explicit ADMIN or OPERATOR assignment SHALL be treated as VIEWER.

#### Scenario: Unassigned user

- **WHEN** an authenticated user has no admin or operator assignment
- **THEN** the system treats that user as a VIEWER

#### Scenario: Admin assignment

- **WHEN** an authenticated user has been assigned the ADMIN role
- **THEN** the system treats that user as an ADMIN

#### Scenario: Operator assignment

- **WHEN** an authenticated user has been assigned the OPERATOR role and not the ADMIN role
- **THEN** the system treats that user as an OPERATOR

#### Scenario: Highest role wins

- **WHEN** a user belongs to both the VIEWER and OPERATOR groups
- **THEN** the system treats that user as an OPERATOR

### Requirement: Viewers may read all attendance data

VIEWERS SHALL be able to view meeting types, saints, tags, meetings, attendance, and reports.

#### Scenario: Viewer browses data

- **WHEN** a VIEWER opens any data listing, detail, or report page
- **THEN** the system displays the requested read-only content

### Requirement: Writes are restricted by role

The system SHALL reject every create, update, delete, archive, and attendance-recording write submitted by a VIEWER. The system SHALL reject writes submitted by an OPERATOR except creating and deleting attendance records and creating saints together with their tag assignments. Restrictions SHALL apply to operations sent directly to the data service, not only through the interface. An ADMIN SHALL be able to perform every write.

#### Scenario: Viewer attempts a direct write

- **WHEN** a VIEWER submits a write request directly to the data service
- **THEN** the system rejects the request and returns no successful mutation result

#### Scenario: Operator attempts a disallowed write

- **WHEN** an OPERATOR submits a request directly to the data service to edit or delete a saint, or to create, edit, or delete a meeting, meeting type, or tag
- **THEN** the system rejects the request and returns no successful mutation result

#### Scenario: Admin performs a write

- **WHEN** an ADMIN submits a valid write request
- **THEN** the system applies the change

### Requirement: Controls are hidden from roles without permission

The interface SHALL NOT offer a user controls for operations their role is not permitted to perform. An ADMIN SHALL see every control an OPERATOR sees.

#### Scenario: Viewer opens a management page

- **WHEN** a VIEWER views a list or detail page
- **THEN** create, edit, delete, archive, and attendance-recording controls are absent or disabled

#### Scenario: Operator opens a management page

- **WHEN** an OPERATOR views a saint, meeting, meeting type, or tag page
- **THEN** controls for editing, archiving, and deleting are absent or disabled, and attendance-recording controls are present

#### Scenario: Admin sees operator controls

- **WHEN** an ADMIN opens a page that offers attendance-recording controls to operators
- **THEN** the same controls are present for the ADMIN

### Requirement: Admin role is granted outside the app

The system SHALL provide a documented operational procedure for granting ADMIN to an existing user without allowing self-service role elevation inside the application.

#### Scenario: Operator promotes a user

- **WHEN** an operator assigns ADMIN to an existing user using the documented procedure
- **THEN** that user has ADMIN capabilities at their next authenticated session

#### Scenario: User cannot elevate themselves

- **WHEN** any authenticated user attempts to change their own role through the application
- **THEN** the system offers no such operation

### Requirement: New registrations are assigned the VIEWER role

The system SHALL add a user to the VIEWER Cognito group when that user completes a self-service sign-up confirmation, so every registered user holds an explicit role before their first sign-in. The system SHALL NOT change group membership for other confirmation events and SHALL NOT add VIEWER to a user who already holds ADMIN or OPERATOR.

#### Scenario: Self-registration confirmed

- **WHEN** a new user confirms self-service sign-up
- **THEN** the system adds that user to the VIEWER group before the user's first sign-in

#### Scenario: Other confirmation events

- **WHEN** a user confirms a password reset or any confirmation event other than sign-up
- **THEN** the system leaves that user's group membership unchanged

#### Scenario: User already holds ADMIN

- **WHEN** a user who already belongs to ADMIN completes a sign-up confirmation
- **THEN** the system does not add VIEWER and does not remove ADMIN

#### Scenario: User already holds OPERATOR

- **WHEN** a user who already belongs to OPERATOR completes a sign-up confirmation
- **THEN** the system does not add VIEWER and does not remove OPERATOR

#### Scenario: Repeated confirmation

- **WHEN** the same sign-up confirmation is processed more than once
- **THEN** the user remains in VIEWER and the operation succeeds without error

#### Scenario: Assignment failure does not block confirmation

- **WHEN** adding the user to VIEWER fails during confirmation
- **THEN** the account is still confirmed, the user can sign in, and the failure is recorded for operator follow-up

### Requirement: Existing users without a role are backfilled

The system SHALL provide a documented operator-run procedure that adds every existing user with no managed group to VIEWER, without changing the membership of users who already belong to ADMIN, OPERATOR, or VIEWER.

#### Scenario: Operator runs the backfill

- **WHEN** an operator runs the documented backfill command against the user pool
- **THEN** every user belonging to none of ADMIN, OPERATOR, or VIEWER becomes a member of VIEWER

#### Scenario: Managed users are left untouched

- **WHEN** the backfill runs and a user already belongs to ADMIN, OPERATOR, or VIEWER
- **THEN** that user's group membership is unchanged

#### Scenario: Backfill is repeatable

- **WHEN** the backfill runs again after a successful run
- **THEN** it reports no changes and exits successfully

#### Scenario: Backfilled role appears at next sign-in

- **WHEN** a backfilled user signs out and signs in again
- **THEN** their session includes the VIEWER group

### Requirement: Operators record attendance and add visitors

An OPERATOR SHALL be able to read all attendance data, create and delete attendance records, and create a saint together with that saint's tag assignments. An OPERATOR SHALL NOT be able to edit, archive, or delete saints or change any other record type.

#### Scenario: Operator records attendance

- **WHEN** an OPERATOR creates or deletes an attendance record
- **THEN** the system applies the change

#### Scenario: Operator adds a visitor

- **WHEN** an OPERATOR creates a saint and assigns tags to it
- **THEN** the system creates the saint and the tag assignments

#### Scenario: Operator cannot edit a saint

- **WHEN** an OPERATOR attempts to change or delete an existing saint
- **THEN** the system rejects the request

### Requirement: Operator role is granted outside the app

The system SHALL provide a documented operational procedure for granting OPERATOR to an existing user without allowing self-service role elevation inside the application.

#### Scenario: Administrator grants operator

- **WHEN** an administrator assigns OPERATOR to an existing user using the documented procedure
- **THEN** that user has OPERATOR capabilities at their next authenticated session

#### Scenario: User cannot elevate themselves to operator

- **WHEN** any authenticated user attempts to change their own role through the application
- **THEN** the system offers no such operation
