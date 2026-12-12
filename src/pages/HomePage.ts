import type { Locator, Page, Response } from '@playwright/test';
import { CatalogFiltersComponent } from '../components/CatalogFiltersComponent';
import { HeaderComponent } from '../components/HeaderComponent';
import { ProductGridComponent, waitForProductList } from '../components/ProductGridComponent';

/** Keyboard steps of the price slider handles (ngx-slider, range 0–200). */
const PRICE_PAGE_STEP = 20;

/** Product catalog at `/`. Default price range 1–100: the five products above $100 are hidden until the maximum is raised. */
export class HomePage {
  readonly header: HeaderComponent;
  readonly products: ProductGridComponent;
  readonly filters: CatalogFiltersComponent;
  readonly searchBox: Locator;
  readonly searchButton: Locator;
  /** The `X` button: clears the search, the filters and the price range. */
  readonly searchResetButton: Locator;
  /** "Searched for: <term>", shown once search results are rendered. */
  readonly searchCaption: Locator;
  /** "<n> products found for '<term>'". */
  readonly searchResultCount: Locator;
  /** Library default names; the value is in `aria-valuenow`. */
  readonly minPriceHandle: Locator;
  readonly maxPriceHandle: Locator;

  constructor(private readonly page: Page) {
    this.header = new HeaderComponent(page);
    this.products = new ProductGridComponent(page);
    this.filters = new CatalogFiltersComponent(page);
    this.searchBox = page.getByRole('textbox', { name: 'Search' });
    this.searchButton = page.getByRole('button', { name: 'Search', exact: true });
    this.searchResetButton = page.getByRole('button', { name: 'X', exact: true });
    this.searchCaption = page.getByTestId('search-caption');
    this.searchResultCount = page.getByTestId('search-result-count');
    this.minPriceHandle = page.getByRole('slider', { name: 'ngx-slider', exact: true });
    this.maxPriceHandle = page.getByRole('slider', { name: 'ngx-slider-max', exact: true });
  }

  async open(): Promise<void> {
    await this.page.goto('/');
  }

  /**
   * Resolves with the answer to this term. The first search goes to `QUERY /products/search` with `{"q":"<term>"}` in
   * the body: matched by the body, so an earlier search answering late cannot resolve it.
   * Terms shorter than 3 characters send nothing (TS-049): use `submitSearch` for them.
   */
  async search(term: string): Promise<Response> {
    const termInBody = `"q":${JSON.stringify(term)}`;
    const results = this.page.waitForResponse(
      (response) =>
        response.request().method() === 'QUERY' &&
        response.url().endsWith('/products/search') &&
        (response.request().postData() ?? '').includes(termInBody),
    );
    await this.submitSearch(term);
    return results;
  }

  /** Types the term and submits it without waiting for an answer: the app may send no request at all (TS-049). */
  async submitSearch(term: string): Promise<void> {
    await this.searchBox.fill(term);
    await this.searchButton.click();
  }

  async resetSearch(): Promise<void> {
    const loaded = waitForProductList(this.page);
    await this.searchResetButton.click();
    await loaded;
  }

  /** Moves the maximum handle with the keyboard; resolves once the list for the new range has answered. */
  async setMaxPrice(max: number): Promise<void> {
    await this.moveHandle(this.maxPriceHandle, max);
  }

  /** Moves the minimum handle with the keyboard; resolves once the list for the new range has answered. */
  async setMinPrice(min: number): Promise<void> {
    await this.moveHandle(this.minPriceHandle, min);
  }

  /**
   * PageUp/PageDown move a handle by 20, arrows by 1, and every key press sends its own list request (no debounce).
   * The app shows whichever answer arrives last, so quick presses can leave a stale range on screen (TS-058):
   * each press waits for its own answer before the next one.
   */
  private async moveHandle(handle: Locator, target: number): Promise<void> {
    const value = await handle.getAttribute('aria-valuenow');
    // Fail loudly instead of reading a missing value as 0 and pressing the wrong keys.
    if (value === null) throw new Error('Price slider handle has no aria-valuenow yet.');
    const current = Number(value);
    const distance = Math.abs(target - current);
    const keys = [
      ...Array<string>(Math.floor(distance / PRICE_PAGE_STEP)).fill(target > current ? 'PageUp' : 'PageDown'),
      ...Array<string>(distance % PRICE_PAGE_STEP).fill(target > current ? 'ArrowRight' : 'ArrowLeft'),
    ];
    for (const key of keys) {
      const loaded = waitForProductList(this.page, '"between":');
      await handle.press(key);
      await loaded;
    }
  }
}
