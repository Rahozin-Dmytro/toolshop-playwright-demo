---
name: new-test
description: Use when asked to write, add or automate a UI or API test, cover a scenario/feature/bug with tests, or extend an existing spec in this Playwright project.
---

# Write a new Playwright test

Follow the steps in order. Do not skip step 1–2 even for "small" tests.

1. **Clarify the scenario.** State in one line: preconditions → action → expected result, and which tags. If the expected result is unknown, ask the user. If a `test-design` table exists, take the scenario, title and tag from it.
2. **Reuse first.** Search `src/pages`, `src/components`, `src/api`, `src/data`, `src/fixtures/index.ts` for what already exists. Extend existing classes instead of creating parallel ones. Also search the specs for the same behaviour; extend the existing spec instead of duplicating coverage.
3. **Explore before writing.** UI tests: open the page with Playwright MCP (`browser_navigate`, `browser_snapshot`). Take role/name/test-id from the accessibility snapshot. Note dynamic parts (spinners, toasts, async lists) — they need web-first assertions. API tests: send real requests, record status and body, compare them with the API docs and report differences. Delete anything you created.
4. **Page Object / client.** Add locators as `readonly` fields and intent-named methods. Register new classes in fixtures. Follow `src/pages/HomePage.ts` / `src/api/BrandClient.ts`.
5. **Spec.** Put it in `tests/e2e/<feature>/` or `tests/api/<feature>/`. Copy the shape of `tests/e2e/cart/cart.spec.ts` or `tests/api/brands/brands.spec.ts`. Data from `src/data` builders; setup/cleanup through fixtures/API.
6. **Prove stability:** `npm run test:new -- <file>` must pass 3/3. On failure open the trace (`npx playwright show-trace test-results/**/trace.zip`) and fix the cause — see skill `fix-flaky-test`. If the app behaves differently from the expected result, do not change the assertion to match it: report the bug to the user. Once confirmed, keep the correct expectation in `test.fixme` with a ticket link, and show that it fails now and would pass after a correct fix.
7. **Prove it can fail:** on a temporary copy of the spec break the expected behaviour once (wrong expected value, `page.route` returning a broken response, `page.addInitScript` mutating app code, or `fixme` unblocked) and run it with `--retries=0`. For API tests `page.route` and `page.addInitScript` do not affect `apiContext` (or the `request` fixture): change the expected value or the sent data instead. It must fail on its own assertion with a clear message. Delete the copy. Details: `.claude/rules/tests.md`.
8. **Quality gate:** `npm run check`.
9. **Review:** run subagent `test-reviewer` once for all new/changed tests. Pass the file list, the scenario from step 1 and the proof of failure. Fix valid findings, then repeat the stability proof, the failure proof for changed tests and `npm run check`. Re-run the reviewer only if assertions or test logic changed, at most once. Skip it for formatting or comment-only changes. Report rejected or open findings with the reason.
10. **Report** in 3–5 lines: files added/changed, scenario covered, how failure was proven, run command, assumptions/open questions (e.g. missing test ids → propose adding `data-test` to the app).

## Checklist before reporting

- [ ] Test name says behaviour: `should <result> when <condition>`
- [ ] Has tag(s), no `test.only`, no unconditional skip
- [ ] Has `annotation: testCase('<ID>')` and a matching row in `docs/test-cases.md` (known bug: `knownBug('TS-xxx')`, status `fixme TS-xxx`)
- [ ] No raw locators in the spec, no XPath, no `nth()` without reason
- [ ] Only web-first assertions, no fixed waits
- [ ] Every absence assertion (`toBeHidden`, `toHaveCount(0)`, `not.*`) follows an anchor that the screen has rendered
- [ ] Seen failing on its own assertion when the behaviour is broken
- [ ] Reviewed by `test-reviewer`, valid findings fixed
- [ ] Independent: passes alone and in parallel, creates and cleans its own data
