---
paths:
  - 'src/api/**/*.ts'
  - 'tests/api/**/*.ts'
  - 'src/data/**/*.ts'
---

# API clients and API tests

- One client per resource (`BrandClient`, `UserClient`), created in fixtures over the `apiContext` fixture
  (API_URL + `Accept: application/json`). Never the built-in `request`: in the e2e project its baseURL is the UI, and
  without the `Accept` header some validation errors come back as a 302 redirect to an HTML page.
- Client methods return the raw `APIResponse` (for status/header checks) plus typed helpers that parse JSON with
  `parseOk` from `src/api/http.ts`: `create(body) → APIResponse`, `createAndParse(body) → Brand` (throws with status +
  trimmed body if not ok).
- Request/response types live in `src/api/types.ts`. No `any`; validate shape with assertions in the spec.
- Tokens are never cached in a client and never hardcoded. A method that needs auth takes `token: string | undefined`
  (`undefined` = anonymous request, for 401 cases); the test passes a fresh token from a fixture (`adminToken`,
  `customerToken`). Why: tokens live 300 s, and `/users/refresh` or `/users/logout` invalidates a token for everyone
  holding it, so a cached or shared token breaks other tests. Logout/refresh only with a token of `createdUser`.
- Seeded accounts (`env.users`) only with the correct password: 3 failed logins lock the account (423) for every worker.
  Wrong-password, lockout and profile-change tests use `createdUser`.
- Never call `POST /refresh`: it is public and reseeds the whole database.
- Specs assert: status code, key fields, and for writes — read-back (GET after POST/PUT) with the exact id string the
  API returned (`GET /brands/{id}` is cached per id string; `/brands/search` is cached and not invalidated by writes).
- Every created entity is deleted in fixture teardown, even if the test fails: `createdBrand` / `createdUser` for
  preconditions, `cleanup.brand(response)` for every `POST /brands` sent inside the test. A delete returns 409 while the
  entity is still referenced (user with favorites or orders, brand used by a product): delete dependants first.
- Test data comes from builders in `src/data`: valid defaults + overrides, unique values per run:
  ```ts
  const brand = buildBrand({ slug: createdBrand.slug });
  ```
- Error bodies differ per endpoint, so assert the exact shape (full list in `docs/exploratory.md`):
  - 401/403/404 from middleware or a missing model: `{"message": "..."}`; login and the users controller use `{"error": "..."}`.
  - 422 from FormRequests (users, brands, categories, favorites, products) is a flat `{"<field>": ["..."]}` with no
    `message` wrapper; carts return `{"message": "...", "errors": {"<field>": ["..."]}}`.
  - 409: `{"<field>": ["... already exists ..."]}` (unique rule), `{"message": "Duplicate Entry"}` (DB constraint),
    `{"success": false, "message": "Seems like this ... is used elsewhere."}` (still referenced).
- Negative tests: one invalid aspect per test (missing field, wrong type, no auth), assert status and error body.
- Global lists (`/brands`, `/users`, product totals) change under parallel workers: assert "contains", not exact count or order.
- Never log full responses with secrets; error messages may include status and trimmed body.
