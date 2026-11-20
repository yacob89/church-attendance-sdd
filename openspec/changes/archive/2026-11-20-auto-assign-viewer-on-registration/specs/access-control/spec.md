# Spec Delta

## ADDED Requirements

### Requirement: New registrations are assigned the VIEWER role

The system SHALL add a user to the VIEWER Cognito group when that user completes a self-service sign-up confirmation, so every registered user holds an explicit role before their first sign-in. The system SHALL NOT change group membership for other confirmation events and SHALL NOT add VIEWER to a user who already holds ADMIN.

#### Scenario: Self-registration confirmed

- **WHEN** a new user confirms self-service sign-up
- **THEN** the system adds that user to the VIEWER group before the user's first sign-in

#### Scenario: Other confirmation events

- **WHEN** a user confirms a password reset or any confirmation event other than sign-up
- **THEN** the system leaves that user's group membership unchanged

#### Scenario: User already holds ADMIN

- **WHEN** a user who already belongs to ADMIN completes a sign-up confirmation
- **THEN** the system does not add VIEWER and does not remove ADMIN

#### Scenario: Repeated confirmation

- **WHEN** the same sign-up confirmation is processed more than once
- **THEN** the user remains in VIEWER and the operation succeeds without error

#### Scenario: Assignment failure does not block confirmation

- **WHEN** adding the user to VIEWER fails during confirmation
- **THEN** the account is still confirmed, the user can sign in, and the failure is recorded for operator follow-up

### Requirement: Existing users without a role are backfilled

The system SHALL provide a documented operator-run procedure that adds every existing user with no managed group to VIEWER, without changing the membership of users who already belong to ADMIN or VIEWER.

#### Scenario: Operator runs the backfill

- **WHEN** an operator runs the documented backfill command against the user pool
- **THEN** every user belonging to neither ADMIN nor VIEWER becomes a member of VIEWER

#### Scenario: Managed users are left untouched

- **WHEN** the backfill runs and a user already belongs to ADMIN or VIEWER
- **THEN** that user's group membership is unchanged

#### Scenario: Backfill is repeatable

- **WHEN** the backfill runs again after a successful run
- **THEN** it reports no changes and exits successfully

#### Scenario: Backfilled role appears at next sign-in

- **WHEN** a backfilled user signs out and signs in again
- **THEN** their session includes the VIEWER group
