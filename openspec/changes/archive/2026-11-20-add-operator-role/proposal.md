# Proposal

## Why

Door check-in is done by volunteers, often several at once. Today the only role that can write attendance is ADMIN, which also allows deleting saints, meeting types, and meetings. Volunteers need a narrower role that can record attendance without the ability to change or delete anything else.

## What Changes

- Introduce a third effective role, **OPERATOR**, delivered as a new `OPERATOR` Cognito group. Roles are ordered ADMIN > OPERATOR > VIEWER and the highest group a user holds is their effective role.
- OPERATORs can read everything a VIEWER can read, create and delete attendance records, and create saints (and assign tags to a saint they create) so visitors can be added at the door. OPERATORs cannot edit, archive, or delete saints, and cannot change meetings, meeting types, or tags.
- These permissions are enforced by the data service, not only the interface.
- The interface offers an OPERATOR only the controls their role permits. Role checks become "at least this role" so an ADMIN keeps every OPERATOR control.
- OPERATOR is granted outside the app, using a documented command alongside the existing ADMIN procedure; there is no in-app role administration.
- The sign-up confirmation trigger and the VIEWER backfill treat OPERATOR as a managed role, so they never downgrade or double-assign an operator.

Not in scope: the check-in page itself, headcount entry permissions (granted in the headcount change), and any in-app user management.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `access-control`: three effective roles with a precedence order; role-based write restrictions that allow OPERATOR attendance and visitor-creation writes; role-aware interface controls; a documented OPERATOR grant procedure; OPERATOR treated as a managed role by the sign-up trigger and backfill.

## Impact

- `amplify/auth/resource.ts`: add the `OPERATOR` group.
- `amplify/data/resource.ts`: group authorization rules on `Attendance`, `Saint`, and `SaintTag`.
- `amplify/auth/post-confirmation/handler.ts` and `scripts/backfill-viewer.mjs`, `scripts/lib/cognito-users.mjs`: managed-group set includes OPERATOR.
- `src/shared/auth` (`roles`, `useRole`, `Can`): role hierarchy and "at least" checks.
- New `scripts/assign-operator.mjs` and an `npm run assign:operator` entry; README role documentation.
- E2E: a new operator test user and operator-permission tests.
- Other changes depend on this one for operator access: `live-attendance-checkin` should land after it.
