# Church Attendance

A fullstack church attendance app built on **AWS Amplify Gen 2** with a React + TypeScript frontend.

The app manages meeting types, church meetings, saints (members), tags, attendance recording, and attendance reports. Every signed-in user can read attendance data; `OPERATOR`s can record attendance and add visitors (create saints with tags), and `ADMIN`s have full create, update, and delete access.

## Stack

- React 19 + TypeScript + Vite
- AWS Amplify Gen 2 (code-first TypeScript backend)
- Cognito (email/password auth, `ADMIN` / `OPERATOR` / `VIEWER` groups), AppSync + DynamoDB (data)
- Amplify UI `Authenticator`
- React Router
- shadcn/ui on Tailwind CSS v4
- TanStack Query, React Hook Form, Zod
- Vitest + Testing Library for unit tests
- Playwright E2E against a live sandbox backend

## Prerequisites

- Node 24 LTS (`nvm use` reads `.nvmrc`)
- [OpenSpec CLI](https://github.com/openspec/openspec) (`bun add -g openspec` or `npm install -g openspec`) for specification and change workflows
- An AWS account with [CDK bootstrapped](https://docs.aws.amazon.com/cdk/v2/guide/bootstrapping.html) in the target region
- AWS credentials available through the `personal` profile (all npm scripts set `AWS_PROFILE=personal` and `AWS_REGION=us-east-1`)

First-time setup, if the region has never been bootstrapped:

```bash
npx aws-cdk@latest bootstrap aws://<account-id>/us-east-1 --profile personal --region us-east-1
```

## Run locally

```bash
npm install
npx playwright install chromium   # first time only, for E2E

npm run sandbox:once              # deploy the backend, writes amplify_outputs.json
npm run dev                       # http://localhost:5173
```

For day-to-day development, run `npm run sandbox` in one terminal to watch backend changes, and `npm run dev` in another.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | Type-check and production build |
| `npm run typecheck` | App + Playwright TypeScript checks |
| `npm run lint` | oxlint |
| `npm run test:unit` | Vitest unit tests |
| `npm run test:unit:watch` | Vitest in watch mode |
| `npm run sandbox` | Amplify sandbox in watch mode |
| `npm run sandbox:once` | Deploy the sandbox once |
| `npm run sandbox:delete` | Delete all sandbox AWS resources |
| `npm run e2e:user` | Create/reset the admin, operator, and viewer E2E users |
| `npm run assign:admin -- <email>` | Grant `ADMIN` to an existing Cognito user |
| `npm run assign:operator -- <email>` | Grant `OPERATOR` to an existing Cognito user |
| `npm run backfill:viewer` | Add `VIEWER` to existing Cognito users with no managed group (supports `-- --dry-run`) |
| `npm run e2e` | Provision the test users and run Playwright |
| `npm run e2e:ui` | Playwright UI mode |
| `npm run e2e:full` | Deploy the sandbox, then run E2E |

## Specification and change management (OpenSpec)

This repository follows **Spec-Driven Development (SDD)** managed by [OpenSpec](https://github.com/openspec/openspec). Specifications represent the living source of truth for all domain requirements, data structures, and access policies. Code changes, Vitest unit tests, and Playwright E2E suites trace directly to scenarios defined in `openspec/`.

### Directory structure

- **`openspec/config.yaml`**: Project configuration setting the workflow schema (`schema: spec-driven`).
- **`openspec/specs/`**: Canonical, living specifications organized by capability domain:
  - `access-control/`: Role definitions (`ADMIN`, `OPERATOR`, `VIEWER`), group hierarchies, and data/route authorization guards.
  - `attendance-recording/`: Live check-in flow, headcount mode, local outbox queue, retry backoff, and multi-operator AppSync subscriptions.
  - `attendance-reporting/`: Aggregations, gender breakdowns (Brothers/Sisters), meeting mode differentiation, and trend calculations.
  - `meeting-types/`: Meeting type configuration, defaults, and deletion rules.
  - `meetings/`: Meeting scheduling, attendance mode selection (`Named` vs. `Headcount`), and recorded status transitions.
  - `saint-directory/`: Saint directory roster, gender assignment (`Brother`, `Sister`, `Not specified`), fuzzy search, and archive/restore lifecycle.
  - `saint-tags/`: Tag taxonomy, color styling, and member associations.
- **`openspec/changes/`**: Active change proposals under review or implementation. Each proposal contains:
  - `proposal.md`: Problem statement, proposed solution, scope, and non-goals.
  - `design.md`: Technical approach, data models, GraphQL operations, and UX patterns.
  - `specs/<capability>/spec.md`: Delta specifications introducing new requirements and Given/When/Then scenarios.
  - `tasks.md`: Phased implementation checklist tracking progress.
- **`openspec/changes/archive/`**: Permanent history of completed and archived changes. When a change is archived, its delta specs merge into the living specs in `openspec/specs/`.

### Common CLI commands

| Command | Purpose |
| --- | --- |
| `openspec list` | List active change proposals and their status |
| `openspec list --specs` | List all core capability specifications and requirement counts |
| `openspec show <name>` | Display details of a spec or active change |
| `openspec view` | Open interactive TUI / web dashboard to explore specs and changes |
| `openspec new change <name>` | Scaffold a new change proposal directory |
| `openspec status --change <name>` | View artifact completion status for a proposal |
| `openspec validate <name>` | Validate change or spec structure against schema rules |
| `openspec archive <name>` | Archive a completed change and merge delta specs into `openspec/specs/` |

### Feature workflow lifecycle

1. **Propose**: Create a proposal directory with `openspec new change <name>` (or use the AI agent skill `openspec-propose`). Author `proposal.md`, `design.md`, delta `specs/`, and `tasks.md`.
2. **Review & Validate**: Verify artifacts with `openspec validate <name>` and `openspec status --change <name>`.
3. **Implement**: Work through tasks in `tasks.md` (or run `openspec-apply-change`). Write frontend code, update Amplify resources, and add unit and E2E tests corresponding to the spec scenarios. Mark completed checklist items in `tasks.md`.
4. **Verify**: Run full validation:
   ```bash
   npm run typecheck && npm run lint && npm run test:unit && npm run e2e
   ```
5. **Archive**: Once all tasks are checked and tests pass, run `openspec archive <name>` (or `openspec-archive-change`). This automatically merges delta specs into `openspec/specs/` and moves the proposal to `openspec/changes/archive/YYYY-MM-DD-<name>/`.

## Saint directory and gender backfill

Each saint has a `gender` attribute (`MALE` / `FEMALE` in the data model, shown as **Brother** / **Sister** in the interface). Creating a saint or saving edits to an existing saint requires choosing **Brother** or **Sister**.

The field is optional at the data layer so existing saints created before gender was added remain readable, usable, and archiveable/restorable without a data migration. They appear as **Not specified** in the directory and detail view. Administrators can select the **Not specified** gender filter on the Saints page to find legacy records and open Edit to assign **Brother** or **Sister**.

## Live attendance check-in

Attendance is recorded on a dedicated phone- and tablet-friendly check-in page at `/meetings/:id/check-in`, reached via **Start check-in** / **Open check-in** on the meeting detail page (`ADMIN` and `OPERATOR` only; `VIEWER` users see the read-only attendance list on the meeting detail page).

### Operator workflow

1. Open a meeting and select **Start check-in** (or **Open check-in**).
2. Use the sticky search bar at the top to find saints by first name, last name, reversed name order, or username. Search is fuzzy and folds accents and letter case.
3. Tap anywhere on a saint's row to mark them present (green highlight + check icon) or tap again to unmark. Rows keep their position when tapped.
4. By default, **Clear search on tap** clears the search field and keeps focus ready for the next arrival; toggle it off (persisted on the device) to keep the current filter text while marking a family.
5. Use the **All / Present / Not marked** filter to review attendance, and watch the sticky live counter for the **Present** total along with **Brothers**, **Sisters**, and **Not specified** counts.
6. If a search finds no match (or from the header **Visitor** button), open **Add visitor** to create a new saint (first name, last name, Brother or Sister, optional tags) and mark them present immediately. The dialog surfaces similar existing saints first to avoid duplicates and requires an active connection.

### Sync behaviour and draft safety

- **Per-tap autosave**: Every tap writes the latest desired state (`present` or `absent`) synchronously to a per-meeting outbox in `localStorage` before updating the screen, then reconciles to DynamoDB using a deterministic `Attendance` row ID (`meetingId#saintId`) so retries and concurrent marks never create duplicates.
- **Visible status**: Each row displays `Pending` while saving, `Saved` once confirmed by the server, or `Unsaved` if delivery failed. The sticky header shows `Saved`, `Saving N`, or `N unsaved`, and escalates to an alert banner with a **Retry now** button if changes remain unsaved.
- **Survives brief drops and reloads**: The sync worker retries with capped exponential backoff (up to 4 concurrent writes) and flushes automatically on `online` and `visibilitychange`. Unsaved marks are restored from `localStorage` after a reload, a `beforeunload` warning guards desktop tabs, and clicking **Sign out** with unsaved marks warns the user while keeping the outbox on the device.
- **Multiple operators**: Open check-in pages subscribe to AppSync create/delete events for the meeting so marks merge and appear live across devices. Because mobile websockets can drop during sleep or network switches, the page also refetches the meeting's attendance via the `meetingId` secondary index on reconnect, visibility change, and a periodic interval.
- **Derived recorded status**: A named meeting counts as **Recorded** whenever at least one saint is marked present and returns to **Not recorded** if everyone is unmarked. All directory, meeting, attendance, and report reads paginate through `nextToken` so directories and meetings with more than 100 rows load completely.

## Headcount attendance mode and reporting breakdown

Each meeting has an opt-in **attendance mode**: **Named** (default) or **Headcount**. Legacy meetings stored without a mode are treated as **Named**. Administrators select the mode when creating a meeting and may only switch modes while nothing is recorded for that meeting (no present saints and no confirmed headcount). Deleting a headcount meeting also removes its confirmed headcount record.

### Headcount check-in workflow

1. Open a headcount meeting and select **Record headcount** (or **Update headcount**) to open `/meetings/:id/check-in` (`ADMIN` and `OPERATOR` only).
2. Enter whole numbers (`0` or more) in the numeric-keypad **Brothers** and **Sisters** fields. Typed entries are kept as a per-meeting local draft in `localStorage` so they survive a page reload without changing the confirmed numbers.
3. Select **Confirm** to save both numbers and derive the total (confirming `0` brothers and `0` sisters marks the meeting **Recorded** with a total of `0`). The **Confirm** button stays disabled when nothing changed or an input is invalid.
4. Confirming sets absolute values (last confirmation wins) and displays who confirmed the headcount and when. Open check-in pages subscribe live to `MeetingHeadcount` updates so another user's confirmation updates the confirmed numbers immediately without overwriting a local draft. No individual saints are listed or recorded for headcount meetings.

### Reports breakdown

- **Consistent breakdown**: Both meeting reports and the chronological attendance trend show **Brothers**, **Sisters**, **Total**, and meeting **Mode** (`Named` or `Headcount`) for every recorded meeting.
- **Named meetings**: Figures are derived from present saints' genders (including a **Not specified** count in the per-meeting dialog), along with the active saint roster count, attendance percentage, and present saint list.
- **Headcount meetings**: Figures come from the confirmed `MeetingHeadcount` row with no saint list and **N/A** for attendance percentage. Headcount meetings appear in the attendance trend by their total and breakdown, and are excluded from attendance percentage aggregates.

## Roles and access control

Every authenticated user has one effective role ordered `ADMIN > OPERATOR > VIEWER` (when a user belongs to multiple groups, the highest role wins):

- **VIEWER**: read-only access to meeting types, saints, tags, meetings, attendance, and reports.
- **OPERATOR**: everything a `VIEWER` can read, plus creating and deleting attendance records, confirming meeting headcounts, and creating saints together with tag assignments (for adding visitors at check-in). Operators cannot edit, archive, or delete saints, and cannot create, edit, or delete meetings, meeting types, or tags.
- **ADMIN**: full read and write access to all records.

Authorization is enforced by the data API, so hiding controls in the UI is never the only protection.

New self-registered users are automatically added to the `VIEWER` Cognito group upon sign-up confirmation via the Cognito post-confirmation trigger, unless they already hold `ADMIN`, `OPERATOR`, or `VIEWER`. Existing users created before the trigger was deployed (or otherwise missing a managed group) can be repaired with the one-off backfill command (users already in `ADMIN`, `OPERATOR`, or `VIEWER` are left untouched):

```bash
npm run backfill:viewer -- --dry-run   # preview changes
npm run backfill:viewer                # assign VIEWER to groupless users
```

Promote an existing user after they have signed up or been created in Cognito (granting a role never removes a higher role):

```bash
npm run assign:operator -- volunteer@example.com
npm run assign:admin -- person@example.com
```

Cognito group membership is embedded in the access token, so any backfilled or promoted user must sign out and sign in again before the new group appears in their session. There is no in-app role administration.

The E2E users are `e2e-admin@example.com` (`ADMIN`), `e2e-operator@example.com` (`OPERATOR`), and `e2e-viewer@example.com` (`VIEWER`), reset idempotently by `npm run e2e:user`. Override them with `.env.e2e` (copy `.env.e2e.example`); that file and `playwright/.auth/` are gitignored.

If `npm install` reports a React 19 peer-dependency conflict while adding the form stack, rerun with `npm install --legacy-peer-deps`; the committed lockfile keeps subsequent installs consistent.

## E2E tests

Playwright signs in through the real Amplify Authenticator against the deployed sandbox. The `setup` project saves authenticated browser states for all three roles to `playwright/.auth/admin.json`, `playwright/.auth/operator.json`, and `playwright/.auth/viewer.json`; specs reuse the admin state by default and opt into the operator or viewer states when testing role-specific behavior.

The suite covers:

- unauthenticated gating of protected routes
- sign-up UI presence
- authenticated dashboard and current user
- navigation across the attendance pages
- sign-out returning to the sign-in screen
- admin CRUD for tags, saints, meeting types, and meetings
- live check-in recording, counter breakdown, quick-add visitor, offline/reload delivery, concurrent two-operator sync, >100-row pagination, and phone/tablet viewport layout
- headcount attendance mode (creation, draft restore across reload, confirmation by admin and operator, live last-confirmation-wins updates, mode-change guard after recording, cascading headcount deletion, and server-side rejection of viewer writes)
- attendance reporting (brothers, sisters, total, and mode across named and headcount meetings, plus percentage exclusion)
- viewer read-only behavior and server-side rejection of viewer writes

The test users are provisioned idempotently through Cognito admin APIs:

```bash
npm run e2e:user
```

`amplify_outputs.json` is generated by the sandbox and is also gitignored. Both the Playwright config and the provisioning script fail with a clear message if it is missing.

**WSL note:** this machine's Node Happy Eyeballs path cannot reach Cognito (IPv6 unreachable, IPv4 connect timeouts). The `e2e:user` script therefore sets `NODE_OPTIONS=--no-network-family-autoselection`. Keep that flag if you invoke the provisioning script directly.

## Cleanup

Sandbox resources are real AWS resources and incur small charges:

```bash
npm run sandbox:delete
```
