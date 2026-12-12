# Toolshop test automation — Playwright UI + API

[![Tests](https://github.com/Rahozin-Dmytro/toolshop-playwright-demo/actions/workflows/tests.yml/badge.svg)](https://github.com/Rahozin-Dmytro/toolshop-playwright-demo/actions/workflows/tests.yml)

UI and API tests for [Toolshop](https://github.com/testsmith-io/practice-software-testing) (practice-software-testing),
a demo web shop built for testers, written with Playwright Test + TypeScript and run against a local Docker copy of the app.

The repo also carries an AI layer for Claude Code that is **enforced**, not just written down: path-scoped rules,
workflow skills, a read-only reviewer subagent, and hooks that block forbidden patterns, lint every edit and
type-check before the agent may finish.

## Start here (5 minutes)

- [`tests/e2e/cart/cart.spec.ts`](tests/e2e/cart/cart.spec.ts) — the canonical UI spec: fixtures, page objects, `test.step`.
- [`tests/e2e/catalog/filters.spec.ts`](tests/e2e/catalog/filters.spec.ts) — deterministic waiting on product lists that use the HTTP `QUERY` method; a race in the app (the last response wins) reproduced with `page.route` (CAT-22 / TS-058).
- [`tests/e2e/checkout/`](tests/e2e/checkout) — payment methods, guest and signed-in orders, boundary values of every field.
- [`docs/test-cases.md`](docs/test-cases.md) — test design: a requirement per case, traced to tests by annotation.
- [`docs/exploratory.md`](docs/exploratory.md) §6 — bug registry from exploratory work on the live app.
- [`CLAUDE.md`](CLAUDE.md) and [`.claude/`](.claude) — the AI layer: rules, skills, reviewer subagent, hooks.

In numbers: 173 tests in 18 files (`npx playwright test --list`); 37 of them are `test.fixme` that keep the correct
expectation for a known app bug; the registry holds 67 bugs, 6 High and 29 Medium.

## Bugs found

Eight of the executed High/Medium findings (the full registry has 67, with steps and expected results:
[`docs/exploratory.md` §6](docs/exploratory.md)). Bugs that a test covers stay in `test.fixme` with the bug id
(here TS-002, TS-024, TS-029, TS-031, TS-036, TS-051, TS-058).

| ID     | Area         | What happens                                                                                            |
| ------ | ------------ | ------------------------------------------------------------------------------------------------------- |
| TS-002 | Security     | `POST /brands` (and PUT/PATCH on brands, categories, products) works without a token                    |
| TS-003 | Security     | A user reads another user's favorite by id                                                              |
| TS-029 | Payment      | Card number, CVV, bank account and gift card code are stored and returned in plain text                 |
| TS-031 | Orders       | A failed payment switch answers 500, yet the invoice is created with `payment: null`                    |
| TS-036 | Payment      | `/payment/check` accepts the method `bitcoin` and any number of BNPL installments                       |
| TS-024 | Registration | The house number typed in the form is not sent, so checkout starts with an empty required field         |
| TS-051 | Catalog      | The eco-friendly checkbox is unticked after a search, but the request still filters by it               |
| TS-058 | Catalog      | Fast price slider changes send unordered requests; the list shows the last response, not the last input |

## What is inside

| Path                                        | What it shows                                                                                                                                                                               |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/e2e/cart/cart.spec.ts`               | UI flow built from fixtures, page objects and `test.step`                                                                                                                                   |
| `tests/e2e/auth/`                           | Negative login in a guest session; access per role; registration with known bugs in `test.fixme`                                                                                            |
| `tests/e2e/checkout/`                       | 5 payment methods, guest and sign-in orders, discounts, boundary values of payment and address                                                                                              |
| `tests/e2e/catalog/`                        | Search, sort, filters, price slider, category pages, Rentals; 11 known bugs as `test.fixme`                                                                                                 |
| `tests/api/brands/brands.spec.ts`           | API CRUD + auth checks with fixture setup/teardown; writes without a token (TS-002) as `test.fixme`                                                                                         |
| `tests/api/products/products.spec.ts`       | Product list API: price limits, parent category slug, CO₂ sort over all pages, a page past the last one; 5 known bugs as `test.fixme`                                                       |
| `tests/api/invoices/invoices.spec.ts`       | Order API: the total comes from the cart, not the request; the owner from the token; another customer cannot read the order; only an admin changes the status; 7 known bugs as `test.fixme` |
| `tests/api/payment/payment-check.spec.ts`   | Payment check API: card fields, expiry, installment plans; 2 known bugs (TS-036) as `test.fixme`                                                                                            |
| `tests/e2e/db/`, `tests/api/db/`, `src/db/` | SQL checks through a read-only account: order amounts stored as shown, JOIN/GROUP BY counts vs the API, bcrypt passwords, card data stored in plain text (TS-029, fixme)                    |
| `src/pages`, `src/components`               | Page Objects and shared UI parts (`HeaderComponent`, `ProductGridComponent`, `CatalogFiltersComponent`)                                                                                     |
| `src/api`, `src/data`, `src/fixtures`       | Typed API clients, unique test data builders, `test.extend` fixtures                                                                                                                        |
| `docs/exploratory.md`, `docs/test-cases.md` | Locator map, API map, bug registry; test cases with a requirement each                                                                                                                      |
| `CLAUDE.md`, `AGENTS.md`, `.claude/`        | Rules, skills, reviewer subagent and hooks for the AI agent                                                                                                                                 |

## Quick start

Requirements: Docker, Node 22 (`.nvmrc`). The images are pinned (Toolshop api and ui to release 2.5, the rest by digest),
so a new upstream push cannot change the app under the tests. Ports are bound to 127.0.0.1: the app and its database
are reachable only from your own machine. The Toolshop images are single-architecture (api/ui amd64, web/cron arm64):
Docker Desktop emulates the other one; on Linux run `docker run --privileged --rm tonistiigi/binfmt --install all` once.

```bash
# 1. Start Toolshop (UI :4200, API :8091, MariaDB :3306), seed the DB with retries, wait for the API and the UI
npm run app:up

# 2. Install and run the tests
cp .env.example .env          # public demo accounts that Toolshop seeds locally
npm ci
npx playwright install chromium
npm run check                 # ESLint + tsc + Prettier
npm test
```

`npm run app:up` can be rerun at any time: it reseeds the app to its seed data and clears the API cache. Seed ids
change on every reseed, so tests look up products, brands and categories by name. A bare `migrate:fresh --seed` is not
enough: the API keeps categories and brands with their old ids in its cache for up to 1 h, and every category or brand
filter then finds nothing.

Tests run on 2 workers by default (`playwright.config.ts`, as in CI), so the suite does not fail on slower machines: the
Toolshop API runs as an emulated amd64 image next to an Angular dev server, and with more parallel browsers its answers
can exceed the tests' 5 s waits. On a strong machine run 4 workers: `npx playwright test --workers=4`.

The read-only DB account is created only when the MariaDB container is first created. A container from before it
existed needs one rebuild: `docker compose up -d --force-recreate --renew-anon-volumes mariadb`, then `npm run app:up`.
An existing `.env` also needs the `DB_*` lines from `.env.example`.

One deliberate difference from the stock setup: `docker-compose.yml` points `api.pwnedpasswords.com` at localhost inside
the API container. Toolshop checks every new password against that external service and occasionally waited 30 s for
it, which made user registration in test setup hang. With the call failing at once, Laravel skips the check, so the
breached-password rule is not active here (details in `docs/exploratory.md`).

## CI

[`.github/workflows/tests.yml`](.github/workflows/tests.yml) runs once for every pull request into `main` and once more on
`main` after the merge:

- `npm run check` goes first, so a lint or type error fails the run before Docker and browsers start.
- Tests run in 2 shards. Each shard starts its own Toolshop in Docker: tests change data, so shards never share a database.
- Blob reports are merged into one HTML report: artifact `playwright-report` of every run (kept 14 days), totals
  and failed tests on the run's summary page, and the report of the latest `main` run on GitHub Pages:
  [rahozin-dmytro.github.io/toolshop-playwright-demo](https://rahozin-dmytro.github.io/toolshop-playwright-demo/).
- gitleaks scans the whole git history, not only the last commit.
- With `CI` set, `retries: 1` only records a trace, and `failOnFlakyTests` turns a pass-on-retry into a red run.
- No secrets are needed: `.env.example` holds only the public demo accounts that Toolshop seeds locally and the
  read-only DB account of the local throwaway database.
- Actions are pinned by commit SHA, the gitleaks image by digest.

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
SPRINT=sprint5-with-bugs npm run app:up
```

Switch back the same way without `SPRINT`. The default (clean) build has real defects of its own: see the bug registry
in `docs/exploratory.md`. Tests for confirmed bugs keep the correct expectation in `test.fixme` with the bug id.

## How the rules work (3 layers)

| Layer               | Files                                                                                     | When it acts                                                                                                                       |
| ------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Context (short)     | `CLAUDE.md` (imports `AGENTS.md`)                                                         | Every session: commands, structure, 10 golden rules, Toolshop specifics, canonical examples                                        |
| Context (on demand) | `.claude/rules/*.md` (path-scoped), `.claude/skills/*`, `.claude/agents/test-reviewer.md` | Rules load when Claude opens matching files; skills load for "write a test" / "fix flaky test"; the reviewer checks every new test |
| Enforcement         | `eslint.config.mjs`, `.claude/settings.json` + `.claude/hooks/*`                          | Hooks block forbidden patterns before writing, lint every edited file, type-check when Claude tries to finish (blocks once)        |

ESLint also protects you without Claude: `npm run check` runs locally and in CI.

## Security

- `AGENTS.md` — rules for any AI agent: credentials only from `src/config/env.ts`, never read `.env*`, `.auth/`,
  `storageState*.json` or `*.har`, never print environment variables, synthetic test data only.
- `.claude/settings.json` → `permissions.deny` blocks Claude's file-read tool on the same files (except `.env.example`);
  verified in a fresh session. It guards the agent's file tools, not every shell command, so `AGENTS.md` and Bash
  permission prompts remain the second line.
- `.cursorignore` keeps the same files away from Cursor; `.gitignore` keeps them, test results and MCP snapshots out of git.
- `.env.example` holds only the public demo accounts that Toolshop seeds into its local database.
- DB checks use `qa_readonly`, a SELECT-only MariaDB account created by `docker/mariadb/01-readonly-user.sql`: a test
  can read what the app stored but cannot change it.

## Commands

| Command                                                              | What it does                                   |
| -------------------------------------------------------------------- | ---------------------------------------------- |
| `npm test`                                                           | All projects (`e2e` + `api`)                   |
| `npm run test:e2e` · `npm run test:api`                              | One project                                    |
| `npm run test:smoke` · `npm run test:regression` · `npm run test:db` | By tag                                         |
| `npm run test:new -- <file>`                                         | A file 3× without retries (proof of stability) |
| `npm run app:up`                                                     | Start Toolshop, seed it, wait until ready      |
| `npm run check`                                                      | ESLint + `tsc --noEmit` + Prettier check       |
| `npm run report`                                                     | Open the last HTML report                      |
