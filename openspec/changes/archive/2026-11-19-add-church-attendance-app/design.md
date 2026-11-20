# Design

## Context

See `proposal.md` for motivation. The current codebase is an auth-only Amplify Gen 2 skeleton:

- `amplify/auth/resource.ts` defines email-only Cognito with no groups.
- `amplify/data/resource.ts` defines one owner-scoped `UserProfile`.
- `src/App.tsx` puts Amplify UI's `<Authenticator>` around `BrowserRouter`; the only routes are placeholder Dashboard and Settings.
- The shell is styled with hand-written CSS in `src/index.css`; Tailwind and shadcn are absent.
- E2E provisioning creates a single Cognito user with the Admin API and one Playwright storage state is shared by every spec.
- AWS scripts hardcode `AWS_PROFILE=personal AWS_REGION=us-east-1`; Cognito calls from Node on this WSL machine need `NODE_OPTIONS=--no-network-family-autoselection`.

The user chose to keep Amplify UI's `<Authenticator>` for sign-in for now, so shadcn covers application pages only.

## Goals / Non-Goals

**Goals:**

- Server-enforced ADMIN/VIEWER separation that holds even when the UI is bypassed.
- A schema that supports per-meeting, per-saint, and time-series reporting without full-table scans.
- Feature-sliced frontend where pages and hooks depend on repository interfaces, not the Amplify client.
- A test strategy that covers domain logic in isolation and the real UI/API integration through Playwright.
- E2E coverage for both roles, including a direct API write attempt from a viewer.

**Non-Goals:**

- In-app user administration or self-service role changes.
- Attendance statuses beyond present/absent (no excused or late).
- Historical roster snapshots; report percentages use the current active roster.
- API-based E2E seeding. Fixtures are created through the UI in a serial setup spec.
- Offline behavior, exports, notifications, and multi-tenant churches.

## Decisions

### 1. Roles live in Cognito groups; API rules enforce them

Declare `ADMIN` and `VIEWER` in `defineAuth({ groups: [...] })`. Every model uses:

```ts
.authorization((allow) => [
  allow.authenticated().to(['read']),
  allow.group('ADMIN'),
])
```

`allow.group('ADMIN')` grants all operations to admins; authenticated read covers everyone else. The VIEWER group is declared for clarity and future use but is not required to read — a user without any group is effectively a viewer. Alternative rejected: a `role` column on `UserProfile`, because model-level authorization cannot enforce a column value without custom authorization mechanisms or a Lambda authorizer. Also rejected: hiding buttons only, which is not security.

Client role detection uses `fetchAuthSession()` and reads `cognito:groups` from the access token. A `useRole()` hook and a `<Can role="ADMIN">` wrapper drive UI gating.

Admin bootstrapping is operational, not in-app:

- `scripts/assign-admin.mjs <email>` resolves the user pool from `amplify_outputs.json` and calls `AdminAddUserToGroupCommand`.
- E2E provisioning calls the same group assignment for its two users.
- A user added to a group must sign in again before the new claim appears in a token; both the script output and the README state this.

### 2. Data model with explicit joins and uniqueness keys

```ts
MeetingType {
  name: string (required)
  nameKey: string (required)           // lowercased name; service-enforced uniqueness
  description?: string
  isActive: boolean (default true)
}

Meeting {
  meetingTypeId: id (required, belongsTo MeetingType)
  date: date (required)
  notes?: string
  attendanceRecordedAt?: datetime     // null = never recorded
}

Saint {
  firstName: string (required)
  lastName: string (required)
  username?: string
  email?: email
  phone?: phone
  isActive: boolean (default true)
}

Tag {
  name: string (required)
  nameKey: string (required)           // lowercased name; service-enforced uniqueness
  color?: string
}

SaintTag {                            // join
  saintId: id (required, belongsTo Saint)
  tagId: id (required, belongsTo Tag)
  pairKey: string (required)           // `${saintId}#${tagId}`; service-enforced uniqueness
}

Attendance {                          // join; row existence = present
  meetingId: id (required, belongsTo Meeting)
  saintId: id (required, belongsTo Saint)
  pairKey: string (required)           // `${meetingId}#${saintId}`; service-enforced uniqueness
}
```

Rationale and alternatives:

- **Explicit join models** over `a.string().array()` ID lists: tag renames and deletions stay consistent, per-saint and per-meeting queries are indexed, and attendance uniqueness is expressible.
- **Binary attendance** (row exists = present): matches the chosen scope. `Meeting.attendanceRecordedAt` distinguishes "recorded with zero present" from "never recorded", which the specs require.
- **`nameKey` and `pairKey` lookup fields** compensate for the absence of case-insensitive and composite uniqueness in the data layer. The data schema has no `.unique()` modifier, so uniqueness is enforced in the application service: it checks for an existing row before writing and surfaces a friendly conflict error. Direct writes that bypass the service could violate the invariant, which is acceptable for this admin-only surface. Secondary indexes keep those checks cheap.
- **Secondary indexes** are required for the access patterns the app will use: `Meeting` by `meetingTypeId` and `date`, `SaintTag` by `saintId` and `tagId`, `Attendance` by `meetingId` and `saintId`, and `Tag`/`MeetingType` by `nameKey` (uniqueness indexes cover the last two). Without them, reports and delete-precondition checks degrade to scans.

Deletion behavior is enforced in application services, not assumed from the data layer:

- Delete `Tag` → delete its `SaintTag` rows first, then the tag.
- Delete `Meeting` → delete its `Attendance` rows first, then the meeting.
- Delete `Saint` → allowed only when no `Attendance` row references it; otherwise reject and offer archive.
- Delete `MeetingType` → allowed only when no `Meeting` references it; otherwise reject and offer retire.

### 3. Frontend: feature slices with repository interfaces

```
src/
  shared/
    auth/            useRole, Can, role constants, route guard
    data/            amplify client, repository error mapping, query client
    ui/              shadcn primitives
  features/
    saints/          domain/  api/  hooks/  components/  pages/
    tags/
    meeting-types/
    meetings/
    attendance/
    reports/
```

Each feature exposes:

- `api/<Feature>Repository.ts` — the interface the rest of the app depends on.
- `api/amplify<Feature>Repository.ts` — implementation over `generateClient<Schema>()`.
- `api/index.ts` — the composition-root instance typed as the interface.
- `domain/` — pure functions and zod schemas (attendance percentage, filter predicates, form validation).
- `hooks/` — TanStack Query hooks that call the repository.

A shared `unwrap` helper maps Amplify's `{ data, errors }` responses into either data or a typed `RepositoryError`. This keeps error handling out of components and makes repositories easy to fake.

Alternative rejected: a repository class per model with a full CRUD surface. The join models need domain-specific operations (assign tag, replace attendance set), not generic CRUD, and a generic base class would add indirection without removing much code.

### 4. Client-side data and forms

- **TanStack Query v5** for caching, loading/error states, and invalidation after mutations. Query keys are namespaced per feature and include filters.
- **react-hook-form + zod** for forms, integrated with shadcn's current `Field` primitives and `Controller` (the newer replacement for the older `Form` wrapper).
- **shadcn/ui on Tailwind CSS v4** for all application pages: table, dialog, form, select, badge, button, alert-dialog, calendar/date input, tabs, skeleton, sonner for toasts.
- **Amplify UI `<Authenticator>` stays** for sign-in, sign-up, and password recovery. It sits outside the Tailwind-styled shell and will look different; accepted for now.

Setup follows the current Vite path: install `tailwindcss` and `@tailwindcss/vite`, add the plugin and `@/*` alias, add `baseUrl`/`paths` to the app tsconfig, replace `src/index.css` with the Tailwind import plus shadcn tokens, then run `shadcn init` and add components. Radix peer ranges may require `--legacy-peer-deps` on React 19; if so, record it in the README rather than pinning old React types.

### 5. Routes and permission surfaces

| Route | Access |
|---|---|
| `/dashboard` | all authenticated |
| `/saints`, `/saints/:id` | all; admin sees create/edit/archive/delete |
| `/tags` | all; admin manages |
| `/meeting-types` | all; admin manages |
| `/meetings`, `/meetings/:id` | all; admin creates/edits/deletes/records |
| `/reports` | all, read-only |
| `/settings` | all, existing placeholder |

Create and edit gestures use shadcn dialogs and inline forms rather than separate admin-only routes, so a viewer who deep-links never reaches a mutation form. Attendance recording is a dialog/sheet opened from the meeting detail page; the detail view itself remains readable.

### 6. Testing

**Unit (new, Vitest + Testing Library, jsdom):**

- Pure domain functions: attendance percentage rounding and not-applicable case, active-saint filtering, date-range filters.
- Zod schemas for saint, tag, meeting type, and meeting forms.
- Repository error mapping and uniqueness-key construction.
- `useRole()` with a mocked `fetchAuthSession`.

**E2E (existing Playwright):**

- `scripts/provision-e2e-user.mjs` becomes role-aware. It creates/resets `ADMIN` and `VIEWER` users and calls `AdminAddUserToGroupCommand`; npm scripts pass both emails (defaults in `e2e/support/test-user.ts`).
- `e2e/auth.setup.ts` signs in both users and writes `playwright/.auth/admin.json` and `playwright/.auth/viewer.json`. The existing `chromium` project keeps the admin state by default; viewer specs call `test.use({ storageState: 'playwright/.auth/viewer.json' })`.
- A serial seed spec is replaced by run-scoped fixtures created through the dev-only bridge with raw GraphQL, with cleanup in `finally`. Each spec then exercises the behavior under test through the UI, and polls the bridge when a fixture must be visible to a later query. This avoids a shared mutable seed and keeps specs independent.
- Specs cover admin CRUD for each entity, meeting creation, attendance recording and editing, reports, viewer read-only pages, and the sign-out/navigation regressions already present.
- **Authorization test:** the app exposes a dev-only bridge when `import.meta.env.DEV` is true: `window.__e2e = { accessToken(), graphqlEndpoint }`. A viewer spec reads the token and posts a raw mutation to AppSync, asserting the response contains an authorization error and no created record. The bridge is dead code in production builds.
- Unit and E2E commands are added to `package.json` (`test`, `test:unit`, `test:e2e`), and `typecheck`/`lint` continue to cover new source.

## Risks / Trade-offs

- **Stale role claim after promotion** → Document that the user must sign out and back in; E2E assigns groups before the sign-in setup runs.
- **Amplify UI and shadcn visual mismatch on the auth screen** → Accepted per the user's decision; keep the Authenticator's footprint to sign-in/sign-up only and style the app shell consistently.
- **Application-level cascades can partially fail** → Delete join rows before parents and tolerate orphaned joins defensively; no transactional guarantee exists across AppSync mutations.
- **Delete guards read referenced records through eventually consistent queries** → A meeting or attendance row created moments earlier can be briefly invisible to the guard. Normal human latency makes this rare; a hard guarantee would need a transactional/Lambda check that the data layer does not expose, so the UI guard remains best-effort.
- **Report percentage uses the current active roster, so historical rates drift when saints are archived** → Show present and active counts beside every percentage; a historical roster snapshot is a future change.
- **Shared sandbox accumulates E2E data** → Run-prefixed names, one worker, and a documented `sandbox:delete` reset; do not assert global counts.
- **Case-insensitive uniqueness depends on the service writing `nameKey`/`pairKey`** → Service-side checks with indexed lookups; the data layer does not enforce uniqueness, and direct writes are admin-only and rare.
- **React 19 peer-dependency friction with shadcn/Radix** → Use `--legacy-peer-deps` if required and record it; reconsider individual components if a peer range is genuinely incompatible.
- **One large change** → Tasks are ordered so the backend, shell, and one vertical slice land before the rest; each phase is independently deployable and testable.

## Migration Plan

1. Deploy the additive schema and auth groups with `npm run sandbox` / `sandbox:once`; existing `UserProfile` data is untouched.
2. Promote the first real admin with `scripts/assign-admin.mjs`, then have that user sign in again.
3. Ship the frontend in the task order below; there is no backfill because all new models start empty.
4. Rollback is reverting the change and redeploying. DynamoDB tables created by the new models may persist until the sandbox is deleted; `npm run sandbox:delete` is the clean dev reset and is billable.

## Open Questions

- Should meetings later gain a time and location, or is date-only sufficient permanently?
- Should reports eventually snapshot the active roster at meeting time, so historical percentages stop moving as saints are archived?
