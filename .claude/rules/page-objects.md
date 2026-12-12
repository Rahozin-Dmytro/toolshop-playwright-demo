---
paths:
  - 'src/pages/**/*.ts'
  - 'src/components/**/*.ts'
---

# Page Objects and components

- One class per page/component. Constructor takes `page: Page` (component: root `Locator`).
- Locators are `readonly` fields defined in the constructor — no locator strings inside methods.
- Methods are user actions named by intent (`addToCart(name)`, `login(user)`), return `Promise<void>`, a value, or another page object.
- No `expect` inside (ESLint blocks importing it). Exception: none — expose a locator and assert in the spec.
- Scope locators to the container: `this.root.getByRole(...)`. Pick a list item by its exact name with
  `filter({ has: page.getByRole('heading', { name, exact: true }) })`, not `nth()` and not `filter({ hasText })`:
  Toolshop names overlap (`Pliers` / `Long Nose Pliers`), and card links have a concatenated accessible name.
- Shared UI (header, modals) → `src/components`, composed into pages as fields, not inherited.
- No base-class chains. A small `open()` per page using relative URL (`baseURL` comes from config).
- Register every new page object in `src/fixtures/pages.fixtures.ts`.

Illustrative only — names may differ from the real `src/pages/HomePage.ts`, which is the one to copy:

```ts
export class HomePage {
  readonly searchBox: Locator;
  readonly searchButton: Locator;

  constructor(private readonly page: Page) {
    this.searchBox = page.getByRole('textbox', { name: 'Search' });
    this.searchButton = page.getByRole('button', { name: 'Search', exact: true });
  }

  async open(): Promise<void> {
    await this.page.goto('/');
  }

  async search(term: string): Promise<void> {
    await this.searchBox.fill(term);
    await this.searchButton.click();
  }

  /** Card link scoped by its exact heading: the link's own name is "Pliers Compare Pliers CO₂: … $12.01". */
  productCard(name: string): Locator {
    return this.page.getByRole('link').filter({ has: this.page.getByRole('heading', { name, exact: true }) });
  }

  async openProduct(name: string): Promise<void> {
    await this.productCard(name).getByRole('heading').click();
  }
}
```
