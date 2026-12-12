import type { Locator, Page } from '@playwright/test';

/** Product cards and pagination, shared by the catalog (`/`) and the category pages (`/category/<slug>`). */
export class ProductGridComponent {
  /** Loaded cards only: the skeletons shown before the first answer have no `product-<id>` test id. */
  readonly cards: Locator;
  readonly names: Locator;
  /** `There are no products found.` — shown for an empty search, filter or category. */
  readonly noResults: Locator;
  /** Not rendered while the list fits on one page. */
  readonly pagination: Locator;
  readonly nextButton: Locator;
  readonly previousButton: Locator;

  constructor(private readonly page: Page) {
    // Seeded ids are upper-case ULIDs, ids created via the API lower-case.
    this.cards = page.getByTestId(/^product-[0-9a-z]{26}$/i);
    this.names = this.cards.getByTestId('product-name');
    this.noResults = page.getByTestId('no-results');
    // The header is a navigation too; the pagination is the one with the Previous button.
    this.pagination = page
      .getByRole('navigation')
      .filter({ has: page.getByRole('button', { name: 'Previous', exact: true }) });
    this.nextButton = this.pagination.getByRole('button', { name: 'Next', exact: true });
    this.previousButton = this.pagination.getByRole('button', { name: 'Previous', exact: true });
  }

  /** Card link scoped by its exact heading: the link's own name is "Pliers Compare Pliers CO₂: … $12.01". */
  card(name: string): Locator {
    return this.page.getByRole('link').filter({ has: this.page.getByRole('heading', { name, exact: true }) });
  }

  /** Clicks the card heading, not the card centre: the card also contains a Compare button. */
  async openProduct(name: string): Promise<void> {
    await this.card(name).getByRole('heading', { name, exact: true }).click();
  }

  /** Page buttons are named `Page-1`, `Page-2`, … */
  numberedButton(pageNumber: number): Locator {
    return this.pagination.getByRole('button', { name: `Page-${pageNumber}`, exact: true });
  }

  /**
   * The `<li>` around a page button. The current page is exposed only as its CSS class `active`
   * (no `aria-current`, TS-057), so this is the only handle to assert it.
   */
  numberedItem(pageNumber: number): Locator {
    // `has` is resolved inside each list item, so the inner locator must not start from the pagination.
    return this.pagination
      .getByRole('listitem')
      .filter({ has: this.page.getByRole('button', { name: `Page-${pageNumber}`, exact: true }) });
  }

  /**
   * Names of the shown cards in alphabetical order, for lists the app returns in no defined order (no sort chosen):
   * compare them as a set with `expect.poll(() => grid.namesInAlphabeticalOrder()).toEqual([...])`.
   */
  async namesInAlphabeticalOrder(): Promise<string[]> {
    return textsInAlphabeticalOrder(this.names);
  }

  /** Resolves once the requested page has answered. */
  async goToPage(pageNumber: number): Promise<void> {
    const loaded = waitForProductList(this.page);
    await this.numberedButton(pageNumber).click();
    await loaded;
  }

  async goToNextPage(): Promise<void> {
    const loaded = waitForProductList(this.page);
    await this.nextButton.click();
    await loaded;
  }
}

/**
 * Next answer of the product list. Lists use HTTP `QUERY /products` with a JSON body (`/products/search` is the
 * search box, see HomePage.search). Start it before the action that sends the request.
 */
export async function waitForProductList(page: Page, bodyPart?: string): Promise<void> {
  await page.waitForResponse(
    (response) =>
      response.request().method() === 'QUERY' &&
      new URL(response.url()).pathname.endsWith('/products') &&
      (bodyPart === undefined || (response.request().postData() ?? '').includes(bodyPart)),
  );
}

/** Trimmed texts of every match in alphabetical order, for lists the app returns in no defined order. */
export async function textsInAlphabeticalOrder(locator: Locator): Promise<string[]> {
  const texts = await locator.allTextContents();
  return texts.map((text) => text.trim()).sort((a, b) => a.localeCompare(b, 'en'));
}
