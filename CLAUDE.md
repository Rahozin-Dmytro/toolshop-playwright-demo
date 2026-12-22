# Playwright automation project

@AGENTS.md

UI E2E + API tests on Playwright Test + TypeScript for Toolshop (practice-software-testing), run locally in Docker. Never use WebdriverIO syntax here.
Detailed rules load automatically from `.claude/rules/` when you open matching files.
Workflows: skill `new-test` (write a test), skill `fix-flaky-test` (stabilize a test).
Review: subagent `test-reviewer` (after writing or changing a test, and on request).
Live-app findings (locators, API rules, known bugs): `docs/exploratory.md`.

## Commands

- App: `npm run app:up` — starts Toolshop in Docker, (re)seeds the DB, clears the API cache, waits for the API and the UI.
  Never a bare `migrate:fresh --seed`: the API cache keeps the old category and brand ids for up to 1 h, so filters find nothing
- `npm test` — all projects · `npm run test:e2e` · `npm run test:api` · `npm run test:smoke` · `npm run test:regression`
- `npm run test:new -- <file>` — run a file 3× without retries (proof of stability)
- `npm run check` — lint + typecheck + format check (must be green before you finish)
- `npx playwright test <file> --debug` / `--trace on` · `npm run report`

## Structure

```
docker-compose.yml     Toolshop app on 127.0.0.1: UI :4200, API :8091, MariaDB :3306 (compose project `pst`); images pinned
docker/mariadb/        init SQL: the read-only DB account `qa_readonly` used by DB checks
scripts/               toolshop-up.sh (`npm run app:up`), warm-up.mjs, ci-summary.mjs (CI job summary)
.github/workflows/     CI: check → 2 shards, each with its own Toolshop → merged HTML report → GitHub Pages; gitleaks
src/config/env.ts      single source of env vars (fails fast if missing)
src/fixtures/          index.ts merges the groups with mergeTests — tests import test/expect ONLY from index:
                       api.fixtures.ts (role session, apiContext, clients, tokens), data.fixtures.ts (createdUser,
                       createdBrand, cleanup, orderRequest, seedCart), pages.fixtures.ts (page objects),
                       db.fixtures.ts (db), annotations.ts (testCase()/knownBug())
src/pages/             one Page Object per page: readonly locators + action methods, no assertions
src/components/        reusable UI parts used by several pages (header, modal, table)
src/api/               API clients over apiContext, typed request/response, token passed per call
src/db/                read-only SQL queries (DbClient, `?` parameters), return data, no assertions
src/data/              test data builders (unique per run)
tests/e2e/<feature>/   UI specs; shared checkout steps in tests/e2e/checkout/steps.ts
tests/api/<feature>/   API specs; tests/*/db/ hold the DB checks (@db)
docs/test-cases.md     test design: a row per test (requirement, status auto / fixme TS-xxx), linked by testCase('<ID>')
docs/exploratory.md    locator map, API map, bug registry from the live app
docs/setup-notes.md    environment details (Docker emulation, API cache, workers, DB account, buggy build), CI, commands
docs/architecture.md   repo map, sessions and roles, AI layer, security (README keeps only the first-screen summary)
```

## Golden rules (non-negotiable)

1. Test user-visible behaviour. One test = one behaviour; independent, parallel-safe, any order.
2. Locators: `getByRole` → `getByLabel`/`getByPlaceholder` → `getByTestId` (`data-test`). No XPath, no CSS chains, no `nth()` without reason.
3. Only web-first assertions (`await expect(locator).toBeVisible()`). Never `waitForTimeout`, `networkidle`, `force: true`, `waitForSelector`.
4. Assertions live in specs. Page Objects/clients return data or locators, never assert.
5. Setup and cleanup through API/fixtures, not UI. Data unique per run (`src/data` builders).
6. No `test.only`, no unconditional `test.skip`, no `eslint-disable`, no `@ts-ignore`, no `any`.
7. Every env value comes from `src/config/env.ts`. No secrets or URLs hardcoded.
8. Reuse before creating: search `src/` for an existing page object/helper first.
9. Get locators from the real page via Playwright MCP snapshot — never guess.
10. Flaky test = bug in the test or app. Find the root cause; never raise timeouts or add retries to hide it.

## Toolshop specifics

- No `auth.setup.ts`, no saved storageState: JWTs live 300 s, and `/users/refresh` or logout invalidates a token for everyone sharing it.
  The `role` option fixture (`'guest' | 'customer' | 'admin'`, default `customer`) logs in via API per test and puts the token into localStorage `auth-token`.
  Clean session: `test.use({ role: 'guest' })`; admin: `test.use({ role: 'admin' })`.
- API clients use the `apiContext` fixture (API_URL + `Accept: application/json`), not the built-in `request`. Clients never cache tokens:
  they take `token: string | undefined` per call, and tests get fresh ones from fixtures (`adminToken`, `customerToken`).
- Seeded accounts get only the correct password: 3 failed logins lock an account (423) for every worker. Wrong passwords and anything
  that changes user state → `createdUser` (registered per test, deleted after it).
- Never call `POST /refresh` (public, reseeds the whole DB).
- Cart lives in sessionStorage (`cart_id`): not in storageState, not tied to the account. Preset it with the `seedCart` fixture.
- Product lists use the HTTP method `QUERY` with a JSON body: `waitForResponse` predicates check `request().postData()`, not the URL.
- Toasts (`role="alert"`) auto-hide after ~5 s: assert them right after the action.
- Seed ids change on every reseed: find products, brands and categories by name. Known app bugs (TS-xxx): `docs/exploratory.md`.

## Canonical examples — copy these patterns

- UI spec with fixtures + steps: `tests/e2e/cart/cart.spec.ts`
- Negative cases / clean session: `tests/e2e/auth/login.spec.ts` · role fixture usage: `tests/e2e/auth/access.spec.ts`
- Page Object: `src/pages/HomePage.ts` · Component: `src/components/HeaderComponent.ts`
- API spec with fixture setup/teardown: `tests/api/brands/brands.spec.ts` · clients: `src/api/BrandClient.ts`, `src/api/UserClient.ts`

## Definition of done

1. New/changed tests pass `npm run test:new -- <file>` (3/3).
2. Each new/changed test was seen failing on its own assertion when the behaviour was broken (see `.claude/rules/tests.md`).
3. `npm run check` is green.
4. New/changed tests were reviewed by subagent `test-reviewer` (not needed for formatting or comment-only changes); valid findings are fixed.
5. Report: what changed, how to run, assumptions, anything left open.

## Enforced automatically (do not try to bypass)

- PreToolUse hook blocks forbidden patterns (see `.claude/hooks/forbidden-patterns.json`) and asks before editing
  lint/ts/Playwright/hook configs, `package.json` and CI workflows. Hooks see only Claude's file tools (Write/Edit); in any file, ESLint in `npm run check`
  (local and CI) still catches `waitForTimeout`, `force`, `.only`, `@ts-ignore`, `any` and fixed delays through `setTimeout`.
- PostToolUse hook runs Prettier + ESLint on every edited `.ts`/`.js` file — fix every reported error before moving on.
  Markdown and JSON are not auto-formatted: `npm run check` includes `prettier --check .`.
- Stop hook runs `tsc` and sends you back once on type errors; it lets the second attempt through, so `npm run check` must still be green.
  If a rule blocks a legitimate case, stop and explain it to the user instead of working around it.
