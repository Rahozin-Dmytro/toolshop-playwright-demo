# Toolshop test automation — Playwright UI + API

[![Tests](https://github.com/Rahozin-Dmytro/toolshop-playwright-demo/actions/workflows/tests.yml/badge.svg)](https://github.com/Rahozin-Dmytro/toolshop-playwright-demo/actions/workflows/tests.yml)

UI and API tests for [Toolshop](https://github.com/testsmith-io/practice-software-testing) (practice-software-testing),
a demo web shop built for testers, written with Playwright Test + TypeScript and run against a local Docker copy of the app.

**[Latest test report](https://rahozin-dmytro.github.io/toolshop-playwright-demo/)** (HTML, `main` branch) ·
[test design](docs/test-cases.md) · [bug registry](docs/exploratory.md)

- 174 tests in 18 files: UI, API and read-only database checks; 67 bugs in the registry
  (6 High, 30 Medium): 63 reproduced on the live app, 4 found by code review.
- **Skipped in the report means a known bug, on purpose.** The 37 skipped tests are `test.fixme`: each one covers a
  verified app bug, keeps the correct expectation and turns green once the bug is fixed.
- An AI layer for Claude Code that is **enforced**, not just written down: path-scoped rules, workflow skills, a
  read-only reviewer subagent, and hooks that block forbidden patterns, lint every edit and type-check before the agent
  may finish.

## Start here (5 minutes)

- [`tests/e2e/cart/cart.spec.ts`](tests/e2e/cart/cart.spec.ts) — the canonical UI spec: fixtures, page objects, `test.step`.
- [`tests/e2e/catalog/filters.spec.ts`](tests/e2e/catalog/filters.spec.ts) — deterministic waiting on product lists that use the HTTP `QUERY` method; a race in the app (the last response wins) reproduced with `page.route` (CAT-22 / TS-058).
- [`tests/e2e/checkout/`](tests/e2e/checkout) — payment methods, guest and signed-in orders, boundary values of every field.
- [`docs/test-cases.md`](docs/test-cases.md) — test design: a requirement per case, traced to tests by annotation.
- [`docs/exploratory.md`](docs/exploratory.md) §6 — bug registry from exploratory work on the live app.
- [`CLAUDE.md`](CLAUDE.md) and [`.claude/`](.claude) — the AI layer: rules, skills, reviewer subagent, hooks
  ([overview](docs/architecture.md#ai-layer)).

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

## Quick start

Requirements: Docker and Node 22 (`.nvmrc`).

```bash
npm run app:up                  # start Toolshop in Docker (UI :4200, API :8091), seed it, wait until it is ready
cp .env.example .env            # public demo accounts that Toolshop seeds locally
npm ci
npx playwright install chromium
npm run check                   # ESLint + tsc + Prettier
npm test
```

Mixed-architecture images and emulation, a slow machine, an older database container, the buggy Toolshop build and
all commands: [`docs/setup-notes.md`](docs/setup-notes.md).

## CI

[`tests.yml`](.github/workflows/tests.yml) runs for every pull request into `main` and again on `main` after the merge:
lint, type and format checks first, then the tests in 2 shards, each with its own Toolshop, then one merged HTML
report, published to [GitHub Pages](https://rahozin-dmytro.github.io/toolshop-playwright-demo/) from `main`. gitleaks
scans the whole git history, and a test that passes only on retry fails the run ([details](docs/setup-notes.md#ci)).

## How I built it

I explored the app together with Claude Code: it collected the locators through Playwright MCP, and I checked them in
the app myself. The findings are in [`docs/exploratory.md`](docs/exploratory.md). I chose what to test and wrote the
test cases, decided the architecture, and reviewed every change before merging. Claude Code wrote most of the code
under the rules in [`.claude/`](.claude); ESLint, type checks and hooks enforce those rules, and every change after
the initial scaffold went through a pull request with green CI.

## Architecture

[`docs/architecture.md`](docs/architecture.md): a map of the repo, why there is no saved `storageState` (tokens live
300 seconds), the AI layer and the security rules.
