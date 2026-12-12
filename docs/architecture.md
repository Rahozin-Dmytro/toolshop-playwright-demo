# Architecture

How the suite is built: where things live, how sessions work, the AI layer and the security rules.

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

## AI layer

The rules for Claude Code work in 3 layers:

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
