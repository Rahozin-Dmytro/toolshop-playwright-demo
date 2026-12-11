# Toolshop test automation — Playwright UI + API

UI and API tests for [Toolshop](https://github.com/testsmith-io/practice-software-testing) (practice-software-testing),
a demo web shop built for testers, written with Playwright Test + TypeScript and run against a local Docker copy of the app.

The repo also carries an AI layer for Claude Code that is **enforced**, not just written down: path-scoped rules,
workflow skills, a read-only reviewer subagent, and hooks that block forbidden patterns, lint every edit and
type-check before the agent may finish.

## What is inside

| Path                                  | What it shows                                                                                                        |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `tests/e2e/cart/cart.spec.ts`         | UI flow built from fixtures, page objects and `test.step`                                                            |
| `tests/e2e/auth/login.spec.ts`        | Negative login cases in a clean (guest) session                                                                      |
| `tests/e2e/auth/access.spec.ts`       | Access per role through the `role` fixture                                                                           |
| `tests/e2e/auth/register.spec.ts`     | Registration: validation, API rules, known bugs kept in `test.fixme`                                                 |
| `tests/e2e/checkout/`                 | Checkout: 5 payment methods, guest and sign-in orders, discounts, boundary values of every payment and address field |
| `tests/api/brands/brands.spec.ts`     | API CRUD + auth checks with fixture setup/teardown                                                                   |
| `src/pages`, `src/components`         | Page Objects (`HomePage`) and shared UI parts (`HeaderComponent`)                                                    |
| `src/api`, `src/data`, `src/fixtures` | Typed API clients, unique test data builders, `test.extend` fixtures                                                 |
| `docs/exploratory.md`                 | Exploratory session: locator map, API map, bug registry, spec-vs-reality                                             |
| `docs/test-cases.md`                  | Test cases with ids, requirement per case, traced to tests by annotation                                             |
| `CLAUDE.md`, `AGENTS.md`, `.claude/`  | Rules, skills, reviewer subagent and hooks for the AI agent                                                          |

## Quick start

Requirements: Docker, Node 22 (`.nvmrc`).

```bash
# 1. Start Toolshop: UI http://localhost:4200, API http://localhost:8091, MariaDB :3306
docker compose up -d
# Once MariaDB accepts connections (rerun if the command cannot connect yet), create and seed the DB:
docker compose exec laravel-api php artisan migrate:fresh --seed

# 2. Install and run the tests
cp .env.example .env          # public demo accounts that Toolshop seeds locally
npm ci
npx playwright install chromium
npm run check                 # ESLint + tsc + Prettier
npm test
```

The same `migrate:fresh --seed` command resets the app to its seed data at any time. Seed ids change on every reseed,
so tests look up products, brands and categories by name.

One deliberate difference from the stock setup: `docker-compose.yml` points `api.pwnedpasswords.com` at localhost inside
the API container. Toolshop checks every new password against that external service and occasionally waited 30 s for
it, which made user registration in test setup hang. With the call failing at once, Laravel skips the check, so the
breached-password rule is not active here (details in `docs/exploratory.md`).

## Sessions and roles — why there is no storageState file

There is no `auth.setup.ts` and no saved `.auth/*.json`. Toolshop JWTs live **300 seconds**, and `GET /users/refresh` or
logout invalidates a token for everyone who shares it: a session saved once would expire mid-run, and one test could
sign out every other test.

- **`role` option fixture** — `'guest' | 'customer' | 'admin'`, default `customer`. Before each test it logs in through
  the API and puts the fresh token into `localStorage['auth-token']` via Playwright's `storageState` fixture.
  Switch per file or `describe`: `test.use({ role: 'guest' })`, `test.use({ role: 'admin' })`.
- **API tokens** — clients never cache tokens. Fixtures (`adminToken`, `customerToken`) give each test a fresh one,
  and every client method that needs auth takes it explicitly.
- **`createdUser`** — a unique customer registered via API for one test and deleted after it. Use it for wrong passwords
  and anything that changes the user: 3 failed logins lock an account, so seeded accounts only ever get the correct password.
- The cart lives in `sessionStorage`, so it is not part of any session state and not tied to the account.
  The `seedCart` fixture creates one via API and hands it to the test's tab.

## Switching to the buggy version

Toolshop ships a build with planted bugs. The API code lives in a Docker volume, so remove the volumes when switching,
otherwise the old code stays:

```bash
docker compose down -v
SPRINT=sprint5-with-bugs docker compose up -d
docker compose exec laravel-api php artisan migrate:fresh --seed
```

Switch back the same way without `SPRINT`. The default (clean) build has real defects of its own: see the bug registry
in `docs/exploratory.md`. Tests for confirmed bugs keep the correct expectation in `test.fixme` with the bug id.

## How the rules work (3 layers)

| Layer               | Files                                                                                     | When it acts                                                                                                                       |
| ------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Context (short)     | `CLAUDE.md` (imports `AGENTS.md`)                                                         | Every session: commands, structure, 10 golden rules, Toolshop specifics, canonical examples                                        |
| Context (on demand) | `.claude/rules/*.md` (path-scoped), `.claude/skills/*`, `.claude/agents/test-reviewer.md` | Rules load when Claude opens matching files; skills load for "write a test" / "fix flaky test"; the reviewer checks every new test |
| Enforcement         | `eslint.config.mjs`, `.claude/settings.json` + `.claude/hooks/*`                          | Hooks block forbidden patterns before writing, lint every edited file, type-check when Claude tries to finish (blocks once)        |

ESLint also protects you without Claude: run `npm run check` (lint + types + Prettier) locally or in CI.
Flakiness policy with `CI` set: `retries: 1` only records a trace, `failOnFlakyTests` turns a pass-on-retry into a red run.

## Security

- `AGENTS.md` — rules for any AI agent: credentials only from `src/config/env.ts`, never read `.env*`, `.auth/`,
  `storageState*.json` or `*.har`, never print environment variables, synthetic test data only.
- `.claude/settings.json` → `permissions.deny` blocks Claude's file-read tool on the same files (except `.env.example`);
  verified in a fresh session. It guards the agent's file tools, not every shell command, so `AGENTS.md` and Bash
  permission prompts remain the second line.
- `.cursorignore` keeps the same files away from Cursor; `.gitignore` keeps them, test results and MCP snapshots out of git.
- `.env.example` holds only the public demo accounts that Toolshop seeds into its local database.

## Commands

| Command                                                            | What it does                                   |
| ------------------------------------------------------------------ | ---------------------------------------------- |
| `npm test`                                                         | All projects (`e2e` + `api`)                   |
| `npm run test:e2e` · `npm run test:api`                            | One project                                    |
| `npm run test:smoke` · `npm run test:regression`                   | By tag                                         |
| `npm run test:new -- <file>`                                       | A file 3× without retries (proof of stability) |
| `npm run check`                                                    | ESLint + `tsc --noEmit` + Prettier check       |
| `npm run report`                                                   | Open the last HTML report                      |
| `docker compose exec laravel-api php artisan migrate:fresh --seed` | Reset Toolshop to its seed data                |
