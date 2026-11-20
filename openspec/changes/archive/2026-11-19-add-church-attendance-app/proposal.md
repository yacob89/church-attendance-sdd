# Proposal

## Why

The repo currently stops at authentication: an email/password sign-in, a placeholder shell, and a single `UserProfile` model. The church needs to record who attended each meeting and report on it, while keeping editing restricted to trusted users. Roles and the attendance domain do not exist yet, so this is the foundational feature change for the app.

## What Changes

- Introduce two roles, `ADMIN` and `VIEWER`, backed by Cognito user-pool groups. All authenticated users can read; only `ADMIN` can create, update, or delete. Enforcement happens at the GraphQL API, with the UI additionally hiding admin-only actions.
- Add the attendance data model: `MeetingType`, `Meeting`, `Saint`, `Tag`, `SaintTag` (saint-to-tag join), and `Attendance` (meeting-to-saint join, presence only).
- Build the application UI with shadcn/ui on Tailwind CSS v4: protected routes for saints, tags, meeting types, meetings, attendance, and reports.
- Keep Amplify UI's `<Authenticator>` for sign-in, sign-up, and password flows for now.
- Add a thin domain/repository layer so pages and hooks depend on interfaces rather than the Amplify client directly.
- Extend the E2E provisioning flow to create both an `ADMIN` and a `VIEWER` test user, and add unit and end-to-end coverage for CRUD, role restrictions, attendance recording, and reports.
- Add a documented way to promote a real user to `ADMIN` (Cognito group assignment) without requiring an in-app user-management screen.

Out of scope for this change: in-app user administration, self-service role changes, per-saint login accounts, email/SMS notifications, CSV/PDF export, and offline support.

## Capabilities

### New Capabilities

- `access-control`: Role model (`ADMIN`, `VIEWER`), group-based API authorization, client-side role detection and UI gating, and admin bootstrapping.
- `saint-directory`: Create, read, update, archive, and reactivate saint records with basic contact information.
- `saint-tags`: Manage the tag vocabulary and assign multiple tags to a saint.
- `meeting-types`: Create, read, update, and retire church meeting types such as Lord's Table, Prayer, and Youth.
- `meetings`: Create and browse dated church meetings, each belonging to exactly one meeting type.
- `attendance-recording`: Record and update which saints attended a meeting.
- `attendance-reporting`: View per-meeting attendance and aggregate attendance reports by meeting type and over time, including per-saint attendance history.

### Modified Capabilities

None. No existing specs cover these behaviors.

## Impact

- **Backend**: `amplify/auth/resource.ts` (groups), `amplify/data/resource.ts` (six models and authorization rules), generated client types in `.amplify/generated`.
- **Frontend**: `src/App.tsx` routes, `src/components/AppShell.tsx` navigation, new `src/features/**`, new `src/shared/**`, Tailwind/shadcn setup replacing hand-written shell CSS in `src/index.css`.
- **Dependencies**: `tailwindcss`, `@tailwindcss/vite`, shadcn/Radix primitives, `@tanstack/react-query`, `react-hook-form`, `zod`, and `vitest` plus testing-library for unit tests.
- **Scripts**: `scripts/provision-e2e-user.mjs` gains role assignment and two-user provisioning; a separate documented script assigns `ADMIN` to a real user.
- **Tests**: `playwright.config.ts` gains per-role storage states, `e2e/auth.setup.ts` signs in both users, and new specs cover admin CRUD, viewer read-only behavior, server-side authorization rejection, attendance, and reports.
- **No breaking changes** to sign-in or existing `UserProfile` behavior. No data migration is required because the new models are additive.
