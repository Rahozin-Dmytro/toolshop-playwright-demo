---
paths:
  - 'tests/**/*.ts'
---

# Writing specs

- Import `test`, `expect` only from `src/fixtures`. Get page objects/clients from fixtures, never `new` them in a spec.
- Structure: `test.describe('<Feature>')` → `test('should <result> when <condition>', { tag: ['@smoke'] }, ...)`.
- Tags: `@smoke` (critical path, fast), `@regression`, `@api`, `@db` (reads MariaDB through `src/db`). Every test has at least one tag.
- Every test links its case: `annotation: testCase('<ID>')` with a row in `docs/test-cases.md` (same title, status `auto`
  or `fixme TS-xxx`); a test of a known bug adds `knownBug('TS-xxx')`.
- Arrange → Act → Assert. Wrap meaningful user steps in `test.step()` so the report reads like a scenario.
- 1 behaviour per test; several `expect`s are fine if they check the same outcome. No `if`/loops in tests — split into separate tests or use parametrization:
  ```ts
  for (const { user, error } of cases) {
    test(`should show error for ${user}`, async ({ loginPage }) => { ... });
  }
  ```
- The browser session comes from the `role` option fixture (default `customer`, fresh API token per test).
  Clean session for auth tests: `test.use({ role: 'guest' })`; admin: `test.use({ role: 'admin' })`.
  Never save or load a storageState file: tokens expire after 300 s.
- Seeded accounts (`env.users`) only with the correct password: 3 failed logins lock the account (423) for every
  worker. Wrong password, lockout, profile or password changes → the `createdUser` fixture.
- Wait for network only via `page.waitForResponse()` started BEFORE the action:
  ```ts
  const added = page.waitForResponse(
    (r) => r.request().method() === 'POST' && /\/carts\/\w+$/.test(r.url()) && r.ok(),
  );
  await productPage.addToCart();
  await added;
  ```
- Product lists and search use the HTTP method `QUERY` with a JSON body (`{"sort":"price,asc"}`), not a query string.
  Match on the body, not the URL:
  ```ts
  const sorted = page.waitForResponse(
    (r) => r.request().method() === 'QUERY' && (r.request().postData() ?? '').includes('"sort":"price,asc"'),
  );
  ```
- Toasts (`role="alert"`) auto-hide after ~5 s: assert them right after the action that shows them.
- Non-UI polling: `await expect.poll(() => client.getStatus(id)).toBe('done')`.
- Soft assertions (`expect.soft`) only for checking many independent fields of one screen.
- Use `test.fixme()` with a ticket link (or a bug id from `docs/exploratory.md`, e.g. `TS-005`) for known app bugs,
  never comment tests out.
- Assertions of absence (`toBeHidden`, `toHaveCount(0)`, `not.*`) need an anchor first: a positive assertion that
  the target screen has rendered. Without it they pass on a page that has not rendered yet.
- Prove every new or changed test can fail: break the expected behaviour once on a temporary copy (wrong expected
  value, broken response via `page.route`, mutated app code via `page.addInitScript`, unblocked `fixme`) and confirm
  it fails **on its own assertion** with a clear message, not earlier for an unrelated reason. Delete the copy after.
  API tests: `page.route` and `page.addInitScript` do not affect `apiContext` (or the `request` fixture), so change
  the expected value or the sent data.
  For `fixme` tests also check the other side: a correct fix (element removed or disabled) must turn them green.
  A test that was never seen red is unproven.

```ts
// BAD                                          // GOOD
await page.waitForTimeout(2000);
await expect(cart.items).toHaveCount(1);
expect(await btn.isVisible()).toBe(true);
await expect(btn).toBeVisible();
await page.locator('//div[3]/button').click();
await page.getByRole('button', { name: 'Checkout' }).click();
```
