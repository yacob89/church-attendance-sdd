# Church Attendance

A fullstack church attendance app built on **AWS Amplify Gen 2** with a React + TypeScript frontend.

The app manages meeting types, church meetings, saints (members), tags, attendance recording, and attendance reports. Every signed-in user can read attendance data; only members of the `ADMIN` Cognito group can create, update, or delete it.

## Stack

- React 19 + TypeScript + Vite
- AWS Amplify Gen 2 (code-first TypeScript backend)
- Cognito (email/password auth, `ADMIN` / `VIEWER` groups), AppSync + DynamoDB (data)
- Amplify UI `Authenticator`
- React Router
- shadcn/ui on Tailwind CSS v4
- TanStack Query, React Hook Form, Zod
- Vitest + Testing Library for unit tests
- Playwright E2E against a live sandbox backend

## Prerequisites

- Node 24 LTS (`nvm use` reads `.nvmrc`)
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
| `npm run e2e:user` | Create/reset the admin and viewer E2E users |
| `npm run assign:admin -- <email>` | Grant `ADMIN` to an existing Cognito user |
| `npm run backfill:viewer` | Add `VIEWER` to existing Cognito users with no managed group (supports `-- --dry-run`) |
| `npm run e2e` | Provision the test users and run Playwright |
| `npm run e2e:ui` | Playwright UI mode |
| `npm run e2e:full` | Deploy the sandbox, then run E2E |

## Saint directory and gender backfill

Each saint has a `gender` attribute (`MALE` / `FEMALE` in the data model, shown as **Brother** / **Sister** in the interface). Creating a saint or saving edits to an existing saint requires choosing **Brother** or **Sister**.

The field is optional at the data layer so existing saints created before gender was added remain readable, usable, and archiveable/restorable without a data migration. They appear as **Not specified** in the directory and detail view. Administrators can select the **Not specified** gender filter on the Saints page to find legacy records and open Edit to assign **Brother** or **Sister**.

## Roles and admin access

Every authenticated user can read meeting types, saints, tags, meetings, attendance, and reports. Creating, editing, deleting, archiving, and recording attendance require membership in the `ADMIN` Cognito group. Authorization is enforced by the data API, so hiding controls in the UI is never the only protection.

New self-registered users are automatically added to the `VIEWER` Cognito group upon sign-up confirmation via the Cognito post-confirmation trigger. Existing users created before the trigger was deployed (or otherwise missing a managed group) can be repaired with the one-off backfill command:

```bash
npm run backfill:viewer -- --dry-run   # preview changes
npm run backfill:viewer                # assign VIEWER to groupless users
```

Promote an existing user, after they have signed up or been created in Cognito:

```bash
npm run assign:admin -- person@example.com
```

Cognito group membership is embedded in the access token, so any backfilled or promoted user must sign out and sign in again before the new group appears in their session. There is no in-app role administration.

The E2E users are `e2e-admin@example.com` (`ADMIN`) and `e2e-viewer@example.com` (`VIEWER`), reset idempotently by `npm run e2e:user`. Override them with `.env.e2e` (copy `.env.e2e.example`); that file and `playwright/.auth/` are gitignored.

If `npm install` reports a React 19 peer-dependency conflict while adding the form stack, rerun with `npm install --legacy-peer-deps`; the committed lockfile keeps subsequent installs consistent.

## E2E tests

Playwright signs in through the real Amplify Authenticator against the deployed sandbox. The `setup` project saves authenticated browser states for both roles to `playwright/.auth/admin.json` and `playwright/.auth/viewer.json`; specs then reuse the admin state by default and opt into the viewer state when testing read-only behavior.

The suite covers:

- unauthenticated gating of protected routes
- sign-up UI presence
- authenticated dashboard and current user
- navigation across the attendance pages
- sign-out returning to the sign-in screen
- admin CRUD for tags, saints, meeting types, and meetings
- attendance recording and reporting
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
