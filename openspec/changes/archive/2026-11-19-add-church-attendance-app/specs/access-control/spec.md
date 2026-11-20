# Spec Delta

## Purpose

Defines the ADMIN and VIEWER roles and guarantees that only admins can change attendance data while every authenticated user can read it.

## ADDED Requirements

### Requirement: Authentication required for application access

The system SHALL require an authenticated session for every application page other than the sign-in experience.

#### Scenario: Unauthenticated visitor

- **WHEN** an unauthenticated visitor opens any application route
- **THEN** the system displays the sign-in experience and does not render attendance data

#### Scenario: Successful sign-in

- **WHEN** a user signs in with valid credentials
- **THEN** the system admits them to the application and exposes only the routes their role permits

### Requirement: Two effective roles

Every authenticated user SHALL have exactly one effective role: ADMIN or VIEWER. A user without an explicit admin assignment SHALL be treated as VIEWER.

#### Scenario: Unassigned user

- **WHEN** an authenticated user has no admin assignment
- **THEN** the system treats that user as a VIEWER

#### Scenario: Admin assignment

- **WHEN** an authenticated user has been assigned the ADMIN role
- **THEN** the system treats that user as an ADMIN

### Requirement: Viewers may read all attendance data

VIEWERS SHALL be able to view meeting types, saints, tags, meetings, attendance, and reports.

#### Scenario: Viewer browses data

- **WHEN** a VIEWER opens any data listing, detail, or report page
- **THEN** the system displays the requested read-only content

### Requirement: Only admins may change data

The system SHALL reject create, update, delete, archive, and attendance-recording operations submitted by a VIEWER, including operations sent directly to the data service rather than through the interface.

#### Scenario: Viewer attempts a direct write

- **WHEN** a VIEWER submits a write request directly to the data service
- **THEN** the system rejects the request and returns no successful mutation result

#### Scenario: Admin performs a write

- **WHEN** an ADMIN submits a valid write request
- **THEN** the system applies the change

### Requirement: Admin-only controls are hidden from viewers

The interface SHALL NOT offer viewers controls for operations they are not permitted to perform.

#### Scenario: Viewer opens a management page

- **WHEN** a VIEWER views a list or detail page
- **THEN** create, edit, delete, archive, and attendance-recording controls are absent or disabled

### Requirement: Admin role is granted outside the app

The system SHALL provide a documented operational procedure for granting ADMIN to an existing user without allowing self-service role elevation inside the application.

#### Scenario: Operator promotes a user

- **WHEN** an operator assigns ADMIN to an existing user using the documented procedure
- **THEN** that user has ADMIN capabilities at their next authenticated session

#### Scenario: User cannot elevate themselves

- **WHEN** any authenticated user attempts to change their own role through the application
- **THEN** the system offers no such operation
