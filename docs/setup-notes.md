# Setup notes

Details behind the [Quick start](../README.md#quick-start): the environment, CI and every command.

## Docker images

Requirements: Docker, Node 22 (`.nvmrc`). The images are pinned (Toolshop api and ui to release 2.5, the rest by digest),
so a new upstream push cannot change the app under the tests. Ports are bound to 127.0.0.1: the app and its database
are reachable only from your own machine.

The Toolshop images are single-architecture (api/ui amd64, web/cron arm64): Docker Desktop emulates the other one; on
Linux run `docker run --privileged --rm tonistiigi/binfmt --install all` once.

## Reseeding and the API cache

`npm run app:up` can be rerun at any time: it reseeds the app to its seed data and clears the API cache. Seed ids
change on every reseed, so tests look up products, brands and categories by name. A bare `migrate:fresh --seed` is not
enough: the API keeps categories and brands with their old ids in its cache for up to 1 h, and every category or brand
filter then finds nothing.

## Workers

Tests run on 2 workers by default (`playwright.config.ts`, as in CI), so the suite does not fail on slower machines: the
Toolshop API runs as an emulated amd64 image next to an Angular dev server, and with more parallel browsers its answers
can exceed the tests' 5 s waits. On a strong machine run 4 workers: `npx playwright test --workers=4`.

## Read-only DB account

The read-only DB account is created only when the MariaDB container is first created. A container from before it
existed needs one rebuild: `docker compose up -d --force-recreate --renew-anon-volumes mariadb`, then `npm run app:up`.
An existing `.env` also needs the `DB_*` lines from `.env.example`.

## Breached-password check is off

One deliberate difference from the stock setup: `docker-compose.yml` points `api.pwnedpasswords.com` at localhost inside
the API container. Toolshop checks every new password against that external service and occasionally waited 30 s for
it, which made user registration in test setup hang. With the call failing at once, Laravel skips the check, so the
breached-password rule is not active here (details in [`exploratory.md`](exploratory.md)).

## Switching to the buggy version

Toolshop ships a build with planted bugs. The API code lives in a Docker volume, so remove the volumes when switching,
otherwise the old code stays:

```bash
docker compose down -v
SPRINT=sprint5-with-bugs npm run app:up
```

Switch back the same way without `SPRINT`. The default (clean) build has real defects of its own: see the bug registry
in [`exploratory.md`](exploratory.md). Tests for confirmed bugs keep the correct expectation in `test.fixme` with the bug id.

## CI

[`.github/workflows/tests.yml`](../.github/workflows/tests.yml) runs once for every pull request into `main` and once
more on `main` after the merge:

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
