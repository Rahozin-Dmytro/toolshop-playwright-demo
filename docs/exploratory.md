# Toolshop — exploratory session notes

Durable record of the exploratory session that the tests and AI rules in this repo are based on.
Re-check anything marked _code review_ before relying on it: it was read from the app source, not executed.

## 1. Session

| Item          | Value                                                                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Date and time | 2026-12-10, 18:58–19:12 Kyiv (16:58–17:12 UTC)                                                                                                 |
| UI            | Playwright MCP, Chromium, `http://localhost:4200`                                                                                              |
| API           | `curl` against `http://localhost:8091` + read-only review of the Laravel code in the container (routes, controllers, FormRequests, migrations) |
| Accounts      | Seeded accounts: correct password only. Wrong-password and lockout checks only on throwaway `@example.com` users, deleted afterwards           |
| Secrets       | No tokens or passwords recorded                                                                                                                |

## 2. Environment and versions

- `docker-compose.yml` in this repo, compose project `pst`: `pst-angular-ui-1` (:4200), `pst-web-1` (nginx, API on :8091),
  `pst-laravel-api-1`, `pst-mariadb-1` (:3306), `pst-cron-1`. Containers started 16:57:11 UTC; seed data created 16:57:19 UTC.
- Images: clean `testsmith/practice-software-testing-sprint5-*` (`SPRINT` unset).
- **Versions disagree:** UI footer `v6.0.0 | Built 2026-07-05 | Angular 20.0.5` (dev mode), document titles end with
  `- Practice Software Testing - Toolshop - v5.0`, API `GET /status` → `{"version":"5.0","environment":"local","app_name":"Toolshop"}`.
  v6 UI features are present: Compare buttons, chat widget, live shop activity widget, "Testing Guide" banner, HTTP `QUERY` for lists.
- OpenAPI: `http://localhost:8091/docs?api-docs.json` (OpenAPI 3.2.0, "Toolshop API" 5.0.0).
- Cron: `invoice:generate` every minute, `order:update` every 10 min (changes invoice statuses). The hourly reseed runs
  only in `production`, not locally.
- Rate limiting: none observed (70× `GET /products`, 70× `GET /brands`, 70× failed `POST /users/login` in ~4.7 s → no 429,
  no `X-RateLimit-*`). Only `/reports/*` is throttled: 60/min per user or IP; 429 body `{"message":"Too many requests"}`.
- Seed data: admin John Doe, customer Jane Doe (`GET /users` lists 3 seeded customers; admins are not listed);
  2 brands (`ForgeFlex Tools`, `MightyCraft Hardware`); 19 categories (3 roots); 50 non-rental products plus rentals
  (Excavator, Bulldozer, Crane); only `Long Nose Pliers` is out of stock.
- **Seed ids are not stable:** seeders call `Str::ulid()` at seed time, so every reseed issues new ids. Seeded ids are
  upper-case ULIDs, ids created via the API are lower-case; DB lookups are case-insensitive.
- Registration and change-password check the password against HIBP (`api.pwnedpasswords.com`, 30 s timeout). A slow
  reply made `POST /users/register` hang for ~30 s (seen 2 of ~44 calls on 2026-12-10, 19:24 and 19:27 Kyiv
  (17:24, 17:27 UTC), `cURL error 28` in `laravel.log`), failing `createdUser` setup. `docker-compose.yml` therefore
  maps that host to `127.0.0.1` in `laravel-api`: the call fails at once and Laravel treats the password as not
  breached (registration ~130 ms). Trade-off: the breached-password rule is off in this environment, so a
  "breached password is rejected" test cannot pass here.

## 3. Sessions and auth

- Token: `localStorage['auth-token']`, JWT (HS256; claims `iss, iat, exp, nbf, jti, sub, prv, role` with `role` = `user` or `admin`).
  No cookies, nothing auth-related in sessionStorage. `POST /users/login` → `{"access_token", "token_type":"bearer", "expires_in":300}`.
- **TTL 300 s.** An expired token gets 401 `{"message":"Unauthorized"}` (checked at 310–315 s).
  `GET /users/refresh` accepts even an expired token, returns a new 300 s token and **invalidates the old one at once**.
  There is no separate refresh token.
- Logout is `GET /users/logout` (POST → 405): 200 `{"message":"Successfully logged out"}`, the token is blacklisted, a second logout → 401.
  UI "Sign out" removes the token and reloads; the guard then sends `/account` → `/auth/login`.
- Customer login lands on `/account`, admin login on `/admin/dashboard`. Network: `POST /users/login` 200 → `GET /users/me` 200 (×2).
- Every page calls `GET /users/me`; as a guest it returns 401 and logs 2–3 console errors
  (`Failed to load resource 401`, `ERROR {message: Unauthorized}`). Filter them before failing a test on console errors.
- **Lockout:** 3 consecutive failed logins set `failed_login_attempts = 3`; the 4th attempt — even with the correct password —
  returns 423 `{"error":"Account locked, too many failed attempts. Please contact the administrator."}` and the UI shows the same text
  in `login-error`. A successful login before the 3rd failure resets the counter. `enabled` stays `true`. Unlock: admin
  `PATCH /users/{id}` `{"failed_login_attempts":0}` → 200, or reseed. A disabled account (`enabled:false`) → 403 `{"error":"Account disabled"}`.
- The authenticated user is cached server-side for 10 min: a deleted user's token still works on `/users/me` until it expires (TS-017).
- UI with an expired token (browser clock moved 6 min ahead with `page.clock`): see TS-011 and TS-012.
- **Cart is not part of the session:** `sessionStorage['cart_id']` and `['cart_quantity']` (badge value), plus `['compare_ids']`.
  It survives `reload()`/`goto()` in the same tab, is gone in a new tab or context, and `context.storageState()` does not contain it.
  Carts have no user id: logging in as the same customer elsewhere shows no cart, and `GET /carts/{id}` needs no auth.
  To preset a cart: `POST /carts` + `POST /carts/{id}` via API, then inject `cart_id` + `cart_quantity` with `page.addInitScript`
  before the app loads (the `seedCart` fixture does this) — or build the cart through the UI in the same page.

## 4. Locator map (UI)

Test-id attribute: `data-test` (`testIdAttribute` in `playwright.config.ts`). Page titles: `Login - …`, `Register - …`,
`Overview - …` (/account), `Dashboard - …` (/admin/dashboard), `Checkout - …`, `<Product name> - …`; home:
`Practice Software Testing - Toolshop - v5.0`.

### Header (all pages)

Scope with `getByRole('navigation').first()`: some pages (e.g. the admin dashboard) also have a pagination `navigation`.

| Element               | Locator                                                                                              | `data-test`                                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Logo                  | `getByRole('link', { name: 'Practice Software Testing - Toolshop' })`                                | –                                                                                                            |
| Home / Contact        | `getByRole('link', { name: 'Home' })` / `{ name: 'Contact' }`                                        | `nav-home`, `nav-contact`                                                                                    |
| Categories dropdown   | `getByRole('button', { name: 'Categories' })`                                                        | `nav-categories`; items `nav-hand-tools`, `nav-power-tools`, `nav-other`, `nav-special-tools`, `nav-rentals` |
| Sign in (guest)       | `getByRole('link', { name: 'Sign in' })`                                                             | `nav-sign-in`                                                                                                |
| User menu (signed in) | `getByRole('button', { name: 'Jane Doe' })` (customer), `'John Doe'` (admin)                         | `nav-menu`                                                                                                   |
| Sign out              | `getByTestId('nav-sign-out')` — `<a>` without `href`, no link role; visible after opening `nav-menu` | `nav-sign-out`                                                                                               |
| Cart link / badge     | `getByRole('link', { name: 'cart', exact: true })` / `getByTestId('cart-quantity')`                  | `nav-cart`, `cart-quantity`                                                                                  |
| Language              | `getByRole('button', { name: 'Select language' })`                                                   | `language-select`, items `lang-en`, `lang-de`, …                                                             |
| Chat / live activity  | `getByRole('button', { name: 'Open chat' })` / `{ name: 'Show live shop activity' }`                 | `chat-toggle`, `live-activity-toggle`                                                                        |

- Cart link and badge are **not rendered** while the cart is empty or absent: assert `toHaveCount(0)` only after an anchor.
- Customer menu links: `nav-my-account`, `nav-my-favorites`, `nav-my-profile`, `nav-my-invoices`, `nav-my-messages`.
  Admin menu links: `nav-admin-dashboard`, `nav-admin-brands`, `nav-admin-categories`, `nav-admin-products`, `nav-admin-orders`,
  `nav-admin-users`, `nav-admin-messages`, `nav-admin-settings`; `Reports` button → `nav-admin-statistics`,
  `nav-average-month-sales`, `nav-average-week-sales`. The header has `button "Categories"` and the admin menu `link "Categories"`: always pass the role.
- Toasts (ngx-toastr, `#toast-container`): `getByRole('alert', { name: 'Product added to shopping cart.' })`; they appear ~100 ms
  after the action and **auto-hide after ~5 s**.

### Login `/auth/login`

The form renders after the app shell: wait with a web-first assertion. Heading `getByRole('heading', { name: 'Login', level: 3 })`.

| Element         | Locator                                                                            | `data-test`                                    |
| --------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------- |
| Email           | `getByLabel('Email address')` (label text includes ` *`), placeholder `Your email` | `email`                                        |
| Password        | `getByLabel('Password')`, placeholder `Your password`                              | `password`                                     |
| Show password   | icon-only button, **no accessible name**                                           | –                                              |
| Submit          | `getByRole('button', { name: 'Login' })`                                           | `login-submit`                                 |
| Register link   | `getByRole('link', { name: 'Register your account' })`                             | `register-link`                                |
| Forgot password | `getByRole('link', { name: 'Forgot your Password?' })`                             | `forgot-password-link`                         |
| Errors          | `div.alert` without role → test ids                                                | `email-error`, `password-error`, `login-error` |

Validation runs on submit only, without an API call: empty → `Email is required` / `Password is required`;
`not-an-email` → `Email format is invalid` (`a@b` passes); 1-char password → `Password length is invalid`.
Unknown email or wrong password → API 401 `{"error":"Unauthorized"}`, `login-error` = `Invalid email or password`.
Repeated failures render the same text, so wait on the `POST /users/login` response per attempt, not on visibility.

After login — customer: `/account`, `getByRole('heading', { name: 'My account', level: 1 })` (`page-title`), tiles
`getByRole('button', { name: 'Favorites' | 'Profile' | 'Invoices' | 'Messages' })` (`nav-favorites`, `nav-profile`, `nav-invoices`, `nav-messages`).
Admin: `/admin/dashboard`, `getByRole('heading', { name: 'Sales over the years', level: 1 })` (`page-title`), second heading `Latest orders`.

### Home `/` (catalog)

No `h1`; h4 headings `Sort`, `Price Range`, `Search`, `Filters`, `By category:`, `By brand:`, `Sustainability:`.

| Element               | Locator                                                                                                                                         | `data-test`                                     |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Product card          | `getByRole('link').filter({ has: page.getByRole('heading', { name, exact: true }) })`, or `getByTestId(/^product-[0-9A-Z]{26}$/)` + same filter | `product-<ULID>`                                |
| Name / price in card  | `card.getByRole('heading', { level: 5 })` / `card.getByTestId('product-price')` (`$14.15`)                                                      | `product-name`, `product-price`                 |
| Out of stock          | `card.getByTestId('out-of-stock')`                                                                                                              | `out-of-stock`                                  |
| Compare (inside link) | `card.getByRole('button', { name: 'Compare' })` (`aria-pressed`)                                                                                | `compare-btn`                                   |
| Search                | `getByRole('textbox', { name: 'Search' })`, `getByRole('button', { name: 'Search' })`, reset `getByRole('button', { name: 'X' })`               | `search-query`, `search-submit`, `search-reset` |
| Sort                  | `getByRole('combobox', { name: 'sort' })`; values `name,asc`, `name,desc`, `price,desc`, `price,asc`, `co2_rating,asc`, `co2_rating,desc`       | `sort`                                          |
| Category / brand      | `getByRole('checkbox', { name: 'Hammer', exact: true })`, `getByRole('checkbox', { name: 'ForgeFlex Tools' })`                                  | `category-<ULID>`, `brand-<ULID>`               |
| Eco filter            | `getByRole('checkbox', { name: 'Show only eco-friendly products' })`                                                                            | `eco-friendly-filter`                           |
| Price slider          | `getByRole('slider', { name: 'ngx-slider' })` / `{ name: 'ngx-slider-max' }`, default 1–100                                                     | –                                               |
| Pagination            | `getByRole('button', { name: 'Page-2' })`, `{ name: 'Next' }`, `{ name: 'Previous' }`                                                           | `pagination-next`, `pagination-prev`            |
| Search result         | `search-caption` (`Searched for: pliers`), `search-result-count`, `no-results` (`There are no products found.`)                                 | as listed                                       |

- Never `getByRole('link', { name })` for a card: its name is the concatenation `Pliers Compare Pliers CO₂: A B C D E $12.01`.
  Names overlap (`Pliers` / `Combination Pliers` / `Long Nose Pliers`, `Hammer` / `Claw Hammer`): always `exact: true`.
  `[data-test^="product-"]` also matches `product-name`/`product-price`.
- First load shows skeleton cards, then 9 cards per page.
- The grid container has a **mutable `data-test`** (`""` → `sorting_started`/`sorting_completed`, `filter_started`/`filter_completed`,
  `search_completed`); a repeated action returns to the same value within ~40 ms, so it can match a stale state. Wait on the response
  and assert the resulting names with `toHaveText([...])` instead.
- Lists use **HTTP `QUERY` with a JSON body**: `QUERY /products` `{"page":"0","sort":"price,asc","between":"price,1,100","by_category":"<id>","by_brand":"<id>","is_rental":"false"}`,
  `QUERY /products/search` `{"q":"hammer"}`. A `waitForResponse` predicate must check `request().postData()`, not the URL.
- The default price range 1–100 hides 5 products (Workbench with Drawers, Wooden Workbench, Random Orbit Sander, Cordless Drill 20V,
  Cordless Drill 18V): the catalog shows 45 products on 5 pages, `GET /products` reports 50.

### Product `/product/{id}`

| Element              | Locator                                                                                         | `data-test`                              |
| -------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Name                 | `getByRole('heading', { level: 1 })`                                                            | `product-name`                           |
| Price                | `getByTestId('unit-price')` — text `14.15`, the `$` is outside the element                      | `unit-price`                             |
| Quantity             | `getByRole('spinbutton', { name: 'Quantity' })`; default 1, min 1, max 99                       | `quantity`                               |
| − / +                | `getByRole('button', { name: 'Decrease quantity' })` / `{ name: 'Increase quantity' }`          | `decrease-quantity`, `increase-quantity` |
| Add to cart          | `getByRole('button', { name: 'Add to cart' })`                                                  | `add-to-cart`                            |
| Favourites / Compare | `getByRole('button', { name: 'Add to favourites' })` (British spelling) / `{ name: 'Compare' }` | `add-to-favorites`, `add-to-compare`     |
| Specs                | heading `Specifications`; rows `spec-row`, cells `spec-name` / `spec-value`                     | `product-specs`                          |

- Add to cart → `POST /carts` (201, only when there is no cart yet) → `POST /carts/{id}` (200) → toast `Product added to shopping cart.`,
  badge shows the cumulative quantity. Max-quantity toast (from source): `You can order at most 99 of this product.`
- Out of stock (`Long Nose Pliers`): Add to cart, quantity and −/+ are disabled, paragraph `Out of stock` (`out-of-stock`); Favourites and Compare stay enabled.

### Cart `/checkout` (step 1 of 4)

| Element            | Locator                                                                               | `data-test`                      |
| ------------------ | ------------------------------------------------------------------------------------- | -------------------------------- |
| Row                | `getByRole('row', { name: /Combination Pliers/ })`                                    | –                                |
| Title / prices     | `row.getByTestId('product-title')` (trailing `&nbsp;`), `product-price`, `line-price` | as listed                        |
| Quantity           | `getByRole('spinbutton', { name: 'Quantity for Combination Pliers' })`                | `product-quantity`               |
| Total              | `getByTestId('cart-total')`                                                           | `cart-total`                     |
| Remove             | **no role, name or test id** (TS-010); only `row.locator('a.btn-danger')`             | –                                |
| Continue / proceed | `getByRole('button', { name: 'Continue Shopping' })` / `getByTestId('proceed-1')`     | `continue-shopping`, `proceed-1` |

- Quantity changes fire on `change` (blur/Tab): `PUT /carts/{id}/product/quantity` → `GET /carts/{id}`, toast `Product quantity updated.`
- Remove: `DELETE /carts/{id}/product/{id}` 204 → toast `Product deleted.`; an emptied cart shows `The cart is empty. Nothing to display.`
  and the header cart link disappears. With no cart at all the page shows only the step indicator (TS-020).
- All 4 wizard steps are in the DOM at once (hidden): `email`, `password`, `login-submit`, `guest-*` (step 2), `country`, `postal_code`,
  `house_number`, `street`, `city`, `state`, `proceed-3` (step 3), `payment-method`, `finish` (step 4). Prefer role queries (they skip hidden elements) or scope.

### Registration `/auth/register`

Heading `getByRole('heading', { name: 'Customer registration', level: 3 })`, submit `getByRole('button', { name: 'Register' })` (`register-submit`).

| Field                                          | Locator                                                                        | `data-test`                                              |
| ---------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------- |
| First / last name                              | `getByLabel('First name')`, `getByLabel('Last name')`                          | `first-name`, `last-name`                                |
| Date of birth                                  | `getByLabel('Date of Birth *')`, placeholder `YYYY-MM-DD` (text input)         | `dob`                                                    |
| Country                                        | `getByRole('combobox', { name: 'Country' })`                                   | `country`                                                |
| Postal code, house number, street, city, state | `getByLabel('Postal code')`, `'House number'`, `'Street'`, `'City'`, `'State'` | `postal_code`, `house_number`, `street`, `city`, `state` |
| Phone / email                                  | `getByLabel('Phone')` / `getByLabel('Email address')` (`type=text`)            | `phone`, `email`                                         |
| Password                                       | `getByLabel('Password', { exact: true })`                                      | `password`                                               |

- Street, city and state may be auto-filled after a postcode lookup (`postcode-lookup-hint`): fill them last or assert their value.
- Empty submit shows `<field>-error` blocks without an API call; several messages share one block (`password-error`, `dob-error`) → `toContainText`.
- The password hint lists 8+ chars, upper + lower case, a number and a symbol; the error says 6 (TS-018).

## 5. API map

### Cross-cutting rules

| Topic        | Behaviour                                                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Accept`     | Always send `Accept: application/json`. Without it carts validation answers **302** to `http://localhost:8091` (HTML); FormRequest endpoints return JSON anyway          |
| Auth         | `Authorization: Bearer <JWT>`, TTL 300 s                                                                                                                                 |
| Ids          | ULID, 26 chars; seeded upper-case, API-created lower-case; lookups case-insensitive; new ids on every reseed                                                             |
| Dates        | `created_at` `YYYY-MM-DD HH:mm:ss` (UTC), `dob` `YYYY-MM-DD`                                                                                                             |
| Lists        | `GET` with a query string or `QUERY` with a JSON body (the UI uses `QUERY`)                                                                                              |
| HTTP cache   | GET brands/categories/products: `Cache-Control: max-age=120, public` + `ETag` (no effect on Playwright)                                                                  |
| Server cache | brands/categories 1 h (`brands.{id}` keyed by the **exact id string**, `brands.search.{q}`), products 5 min, auth user 10 min; any product write flushes the whole cache |

### Error shapes

| Status | Body                                                                                                                                                                                                                                                                                                                       |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 401    | `{"message":"Unauthorized"}` — no token, garbage, tampered, expired, after logout/refresh. Login: `{"error":"Unauthorized"}` / `{"error":"Invalid login request"}`                                                                                                                                                         |
| 403    | `{"message":"Forbidden"}` (`role:admin` middleware); users controller `{"error":"You can only update your own data."}`; login `{"error":"Account disabled"}`                                                                                                                                                               |
| 404    | Model `{"message":"Requested item not found"}`; unknown route `{"message":"Resource not found"}`; users `{"error":"No query results for model [App\\Models\\User] <id>"}` or `{"error":"You are not authorized to view this user."}`; carts `{"message":"Cart not found"}`, `"Cart doesn't exist"`, `"Cart doesnt exists"` |
| 405    | `{"message":"Method is not allowed for the requested route"}`                                                                                                                                                                                                                                                              |
| 409    | Unique rule only: `{"<field>":["A brand already exists with this slug."]}`; DB: `{"message":"Duplicate Entry"}`; still referenced: `{"success":false,"message":"Seems like this brand is used elsewhere."}` (or `customer`)                                                                                                |
| 422    | FormRequests (users, brands, categories, favorites, products): flat `{"<field>":["..."]}`; carts: `{"message":"...","errors":{"<field>":["..."]}}`. Unique + another error together → 422 with both. Invalid JSON → treated as empty body                                                                                  |
| 423    | Login of a locked account: `{"error":"Account locked, too many failed attempts. Please contact the administrator."}`                                                                                                                                                                                                       |
| 500    | `{"message":"Something went wrong"}` for unhandled SQL/FK errors; `/users/refresh` without a token → full stack trace (`APP_DEBUG` on)                                                                                                                                                                                     |

### Endpoints

| Endpoint                                                           | Auth (actual)     | Success                                                          | Notable errors and quirks                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------ | ----------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /users/login`                                                | none              | 200 token, `expires_in: 300`                                     | 401 / 423 / 403 with `error` key; email format not checked                                                                                                                                                                                                         |
| `GET /users/me`                                                    | any user          | 200 user + `address` object                                      | admin-only fields: `enabled`, `role`, `failed_login_attempts`                                                                                                                                                                                                      |
| `GET /users/logout`, `GET /users/refresh`                          | bearer            | 200; old token invalid at once                                   | POST → 405; refresh without token → 500 (TS-004)                                                                                                                                                                                                                   |
| `POST /users/register`                                             | none              | 201 user with lower-case `id`, no token                          | required `first_name` ≤40, `last_name` ≤20, `email` (unique, case-insensitive), `password` ≥8 + upper/lower/number/symbol + not in HIBP; `dob` 18–75 years; 409 duplicate email; extra fields such as `role` ignored; email and phone formats not checked (TS-005) |
| `GET /users/{id}`                                                  | self or admin     | 200                                                              | another user's id as customer → 404 (not 403); unknown id → 404 `error` key                                                                                                                                                                                        |
| `GET /users`, `GET /users/search`                                  | admin             | 200 paginated, 15 per page, `role=user` only                     | customer → 403                                                                                                                                                                                                                                                     |
| `PUT/PATCH /users/{id}`                                            | self or admin     | 200 `{"success":true}`                                           | another user → 403 `error` key; `role` ignored                                                                                                                                                                                                                     |
| `DELETE /users/{id}`                                               | admin             | 204                                                              | customer → 403; user with favorites → 409 (orders too, _code review_); unknown id → 500 (TS-013)                                                                                                                                                                   |
| `GET /brands`, `/brands/{id}`, `/brands/search`                    | none              | 200 `[{id,name,slug}]` (no pagination) / `{id,name,slug}`        | unknown id → 404; search cached 1 h, not invalidated by writes                                                                                                                                                                                                     |
| `POST /brands`                                                     | **none** (TS-002) | 201 `{name,slug,id}`                                             | `name` and `slug` required, ≤120; slug `alpha_dash` (upper case allowed); duplicate slug → 409 field shape                                                                                                                                                         |
| `PUT /brands/{id}`                                                 | **none**          | 200 `{"success":true}`; partial, `{}` allowed                    | duplicate slug → 409 `{"message":"Duplicate Entry"}`                                                                                                                                                                                                               |
| `PATCH /brands/{id}`                                               | **none**          | 200 `{"success":true}`                                           | duplicate slug → 409 field shape; own current slug → 409 (TS-008)                                                                                                                                                                                                  |
| `DELETE /brands/{id}`                                              | admin             | 204; again → 404                                                 | no token 401, customer 403; used by a product → 409                                                                                                                                                                                                                |
| `GET /categories`, `/categories/tree[/{id}]`, `/categories/search` | none              | 200 flat list of 19 / tree with 3 roots                          | `GET /categories/{id}` → 405 (TS-016)                                                                                                                                                                                                                              |
| `POST`, `PUT/PATCH /categories[/{id}]`                             | **none** (TS-002) | 201 `{name,slug,id}` / 200 `{"success":true}`                    | duplicate slug → 409; unknown `parent_id` → 500 (TS-007)                                                                                                                                                                                                           |
| `DELETE /categories/{id}`                                          | admin             | 204; again → 404                                                 | no token 401, customer 403                                                                                                                                                                                                                                         |
| `POST /favorites`                                                  | any user          | 201 `{product_id,user_id,id}`                                    | 422 missing/invalid `product_id`; same user + product → 409 `Duplicate Entry`; `user_id` in body ignored                                                                                                                                                           |
| `GET /favorites`, `GET /favorites/{id}`                            | any user          | 200 own list / one favorite                                      | another user's favorite readable by id (TS-003)                                                                                                                                                                                                                    |
| `DELETE /favorites/{id}`                                           | any user          | 204                                                              | always 204, deletes only own (TS-014); prove deletion with GET → 404                                                                                                                                                                                               |
| `POST /carts`                                                      | none              | 201 `{"id"}`                                                     | optional `lat`, `lng`                                                                                                                                                                                                                                              |
| `POST /carts/{id}`                                                 | none              | 200 `{"result":"item added or updated"}`                         | `quantity` int 1–99; same product again adds up; out-of-stock product accepted (TS-009); unknown cart → 404                                                                                                                                                        |
| `GET /carts/{id}`                                                  | none              | 200 with `cart_items[].product`                                  | unknown → 404                                                                                                                                                                                                                                                      |
| `PUT /carts/{id}/product/quantity`                                 | none              | 200 `{"result":"item added or updated"}`                         | product not in cart → 200, nothing changes                                                                                                                                                                                                                         |
| `DELETE /carts/{id}[/product/{productId}]`                         | none              | 204                                                              | 204 even if the product is not in the cart; repeated cart delete → 404                                                                                                                                                                                             |
| `GET /products`, `/products/search`                                | none              | 200 paginated, `per_page` 9 (fixed), rentals excluded by default | params `page`, `by_brand`, `by_category`, `by_category_slug`, `is_rental`, `between=price,10,15`, `sort`, `q`, `eco_friendly`, `by_spec`; unknown sort column → 500 (TS-006); search without `q` → empty page                                                      |
| `GET /products/{id}`                                               | none              | 200 + `specs[]`, `category.parent_id`                            | unknown → 404; `brand` has no `slug`                                                                                                                                                                                                                               |
| `POST/PUT/PATCH /products[/{id}]`                                  | **none** (TS-002) | 201 / 200                                                        | POST requires `name, price, category_id, brand_id, is_location_offer, is_rental, product_image_id`; any write flushes the cache                                                                                                                                    |
| `DELETE /products/{id}`                                            | admin             | 204                                                              | customer 403                                                                                                                                                                                                                                                       |
| `POST /refresh`                                                    | **none** (TS-001) | reseeds the DB (_code review_)                                   | never call it from tests                                                                                                                                                                                                                                           |

## 6. Bug registry (clean `sprint5` build)

Severity: **High** — security or data loss; **Medium** — wrong behaviour or an unhandled error a user or client can hit;
**Low** — wrong status or message with no further harm, cosmetic, console noise.

| ID     | Area                 | Steps                                                                                                          | Expected                                                         | Actual                                                                                                                       | Severity |
| ------ | -------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------- |
| TS-001 | API / admin          | _Code review, not executed:_ `POST /refresh` without a token                                                   | 401/403, or no such route outside development                    | Route is public, runs `migrate:fresh --seed` + `Cache::flush()`: every record and id is recreated; not in the OpenAPI spec   | High     |
| TS-002 | API / catalog        | `POST /brands` `{"name","slug"}` without `Authorization` (same for PUT/PATCH brands, categories, products)     | 401, as for `DELETE` on the same resources                       | 201 / 200: anyone can create or change brands, categories and products (spec declares no security either)                    | High     |
| TS-003 | API / favorites      | User A `POST /favorites`; user B `GET /favorites/{A's id}` with B's token                                      | 404 or 403                                                       | 200 `{id, user_id, product_id}` of user A (admin too)                                                                        | Medium   |
| TS-004 | API / auth           | `GET /users/refresh` without a token                                                                           | 401 `{"message":"Unauthorized"}` (spec)                          | 500 with a full stack trace (`APP_DEBUG` on)                                                                                 | Medium   |
| TS-005 | API / users          | `POST /users/register` with a valid body and `"email":"not-an-email"`                                          | 422 (spec: `format: email`)                                      | 201, user created                                                                                                            | Medium   |
| TS-006 | API / products       | `GET /products?sort=<unknown column>,asc`                                                                      | 422, or the sort ignored                                         | 500                                                                                                                          | Medium   |
| TS-007 | API / categories     | `POST /categories` with a `parent_id` that does not exist                                                      | 422 (spec: 404/422)                                              | 500 `{"message":"Something went wrong"}`                                                                                     | Medium   |
| TS-008 | API / brands         | Create a brand; `PATCH /brands/{id}` `{"slug":"<its current slug>"}`                                           | 200 `{"success":true}`                                           | 409 `{"slug":["A brand already exists with this slug."]}` (unique rule does not ignore the brand itself)                     | Medium   |
| TS-009 | API / carts          | `POST /carts/{id}` `{"product_id":"<Long Nose Pliers>","quantity":1}`                                          | 422: out of stock (the UI disables Add to cart for it)           | 200, item added                                                                                                              | Medium   |
| TS-010 | UI / cart (a11y)     | Add a product, open `/checkout`, inspect the remove control in the row                                         | Button with an accessible name, e.g. "Remove Combination Pliers" | Icon-only `<a class="btn btn-danger">` without `href`, role, name or test id                                                 | Medium   |
| TS-011 | UI / session         | Sign in as customer; move the browser clock 6 min ahead (`page.clock`); open `/`                               | Session refreshed (user menu) or `Sign in` shown                 | Header shows neither `Sign in` nor the user menu, only Home / Categories / Contact (2/2)                                     | Medium   |
| TS-012 | UI / session         | As TS-011, then open `/account`                                                                                | Token refreshed, user stays on `/account`                        | `GET /users/refresh` 200, then `GET /users/me` 401 (likely sent with the old, now invalid token) → `/auth/login`             | Medium   |
| TS-013 | API / users          | Admin `DELETE /users/{id}` for an id that does not exist (or was already deleted)                              | 404 (spec)                                                       | 500 `{"error":"No query results for model [App\\Models\\User] <id>"}`                                                        | Low      |
| TS-014 | API / favorites      | `DELETE /favorites/{id}` for an unknown id, an already deleted one, or another user's favorite                 | 404 (spec)                                                       | Always 204; another user's favorite is not deleted but the caller still gets 204                                             | Low      |
| TS-015 | API / brands (cache) | Create a brand; `GET /brands/{ID in upper case}`; admin `DELETE /brands/{id}` → 204; repeat the upper-case GET | 404                                                              | 200 with the deleted brand for up to 1 h: delete clears the cache key of the exact id string only                            | Low      |
| TS-016 | API / categories     | `GET /categories/{id}`                                                                                         | 200 with the category, like `/brands/{id}` and `/products/{id}`  | 405 (the route exists only for PUT/PATCH/DELETE; the spec has no GET either — consistency gap)                               | Low      |
| TS-017 | API / auth           | Register and log in a user; admin `DELETE /users/{id}` → 204; `GET /users/me` with the user's token            | 401                                                              | 200 until the token expires (auth user cached 10 min)                                                                        | Low      |
| TS-018 | UI / registration    | Open `/auth/register`, submit the empty form                                                                   | Password error matches the rule (min 8, as the hint and API)     | `password-error` says `Password must be minimal 6 characters long.` while the hint says `Be at least 8 characters long`      | Low      |
| TS-019 | UI / checkout        | Add a product, open `/checkout`, watch the console                                                             | No errors                                                        | `TypeError: Cannot read properties of undefined (reading 'cart_items')` on first render, several times                       | Low      |
| TS-020 | UI / checkout        | Fresh context (no `cart_id`), open `/checkout`                                                                 | Empty-cart message                                               | Only the step indicator; `The cart is empty. Nothing to display.` appears only after a cart existed                          | Low      |
| TS-021 | UI / a11y            | Inspect the show-password buttons (login, register) and `Sign out` in the user menu                            | Named buttons; `Sign out` as a link or button                    | Show-password buttons have no accessible name; `Sign out` is `<a>` without `href`, so it has no link role                    | Low      |
| TS-022 | UI / access          | Sign in as customer, open `/admin/dashboard` (same for admin opening `/account`)                               | "Access denied" message or a page for the current role           | Redirect to the login form with no message while the header still shows the signed-in user (`AdminAuthGuard` → `auth/login`) | Low      |
| TS-023 | UI / a11y            | Add a product, open `/checkout`, inspect the remove control of a row                                           | Button with an accessible name                                   | `<a class="btn-danger">` icon without `href`, role, name or `data-test`; tests have to use a CSS locator                     | Low      |

## 7. Spec vs reality

| Endpoint                           | OpenAPI spec                                                      | Actual                                                                               |
| ---------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `POST /users/login`                | only 200                                                          | 401 / 423 / 403 with an `error` key                                                  |
| `GET /users/refresh` no token      | 401                                                               | 500 + stack trace (TS-004)                                                           |
| `POST /users/register`             | `email` `format: email`                                           | format not checked (TS-005); password also checked against HIBP, `dob` 18–75         |
| `GET /users/{id}` not found        | `{"message":"Requested item not found"}`                          | `{"error":"No query results …"}`; another user's id → 404 `error`                    |
| `DELETE /users/{id}` not found     | 404                                                               | 500 (TS-013)                                                                         |
| `GET /users/search`                | array                                                             | paginated object                                                                     |
| Brand / category request bodies    | no required fields                                                | `name` and `slug` required on POST                                                   |
| `PUT /brands/{id}` duplicate slug  | DuplicateConflictResponse                                         | `{"message":"Duplicate Entry"}`                                                      |
| Catalog writes                     | no security                                                       | matches the spec — but no auth at all (TS-002)                                       |
| 422 responses                      | no schema                                                         | flat `{field:[msgs]}`; carts `{message, errors}`                                     |
| `GET /categories`                  | items with `sub_categories`                                       | flat `{id,name,slug,parent_id}`                                                      |
| `POST /categories` bad `parent_id` | 404 / 422                                                         | 500 (TS-007)                                                                         |
| `POST /favorites`                  | 200                                                               | 201                                                                                  |
| `DELETE /favorites/{id}` not found | 404                                                               | always 204 (TS-014)                                                                  |
| `GET /carts/{id}`                  | `{id}`                                                            | full structure with `cart_items`                                                     |
| `PUT /carts/{id}/product/quantity` | `{"success":true}`                                                | `{"result":"item added or updated"}`; product not in cart → 200, no change           |
| Carts delete                       | 401 listed                                                        | no auth on any cart endpoint                                                         |
| `Product.brand`                    | BrandResponse with `slug`                                         | `{id, name}`                                                                         |
| `GET /products` params             | `by_brand`, `by_category`, `is_rental`, `between`, `sort`, `page` | also `q`, `by_category_slug`, `eco_friendly`, `by_spec`; unknown sort → 500 (TS-006) |
| `GET /products/{id}`               | ProductResponse                                                   | plus `specs[]`, `category.parent_id`                                                 |
| `POST /refresh`                    | not documented                                                    | public DB reseed (TS-001, _code review_)                                             |

## 8. Risks for parallel runs

1. `POST /refresh` reseeds everything for everyone — never call it from tests.
2. Seeded accounts are shared: 3 failed logins lock one for every test until an admin resets it or the DB is reseeded.
   Negative login tests run only on a user created for the test.
3. Tokens live 300 s, and `/users/logout` or `/users/refresh` kills the token for everyone holding it: one fresh token per test,
   logout/refresh only with a throwaway user's token.
4. Unique constraints: `users.email` (case-insensitive), `brands.slug`, `categories.slug`, `favorites(user_id, product_id)` —
   two tests adding the same product to the same shared user's favorites collide with 409.
5. Global lists (`/brands`, `/categories`, `/users`, product totals) change while other workers run: assert "contains", not counts or order.
6. Caches: brands/categories 1 h keyed by the exact id string, `/brands/search` not invalidated, any product write flushes the whole cache,
   auth user cached 10 min. Read back with the id string the API returned.
7. A user with orders cannot be deleted (409; invoices have no delete endpoint — _code review_), so do not let throwaway users check out
   unless leaving them in the DB is acceptable. A user with favorites → delete the favorites first.
8. Carts are anonymous and isolated by id: safe in parallel, but they are lost between tabs and contexts.
9. Cron jobs change invoice statuses every 10 min: do not assert on a status a job may have moved.
10. Seed ids change on every reseed: look entities up by name.

## 9. Session side effects

- Users, brands, a product, a category, favorites and carts created during the session were deleted and verified (GET → 404 or absent from lists);
  some guest and customer carts were left (unowned, harmless).
- After the session `GET /brands/01M9GEFVRSNSB9NSX39DSCNGE1` (upper-case id of a deleted brand) kept returning 200 until the cache
  expired around 20:03 Kyiv (18:03 UTC) — TS-015.
- Seeded accounts received only correct-password logins; their `failed_login_attempts` stayed 0.
