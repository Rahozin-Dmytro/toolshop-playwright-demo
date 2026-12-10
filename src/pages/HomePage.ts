import type { Locator, Page } from '@playwright/test';
import { HeaderComponent } from '../components/HeaderComponent';

/** Product catalog at `/`. */
export class HomePage {
  readonly header: HeaderComponent;
  readonly searchBox: Locator;
  readonly searchButton: Locator;
  /** "Searched for: <term>", shown once search results are rendered. */
  readonly searchCaption: Locator;

  constructor(private readonly page: Page) {
    this.header = new HeaderComponent(page);
    this.searchBox = page.getByRole('textbox', { name: 'Search' });
    this.searchButton = page.getByRole('button', { name: 'Search', exact: true });
    this.searchCaption = page.getByTestId('search-caption');
  }

  async open(): Promise<void> {
    await this.page.goto('/');
  }

  /** Resolves once the search API has answered. The list request uses HTTP method QUERY with the term in the body. */
  async search(term: string): Promise<void> {
    const results = this.page.waitForResponse(
      (response) => response.request().method() === 'QUERY' && response.url().endsWith('/products/search'),
    );
    await this.searchBox.fill(term);
    await this.searchButton.click();
    await results;
  }

  /** Card link scoped by its exact heading: the link's own name is "Pliers Compare Pliers CO₂: … $12.01". */
  productCard(name: string): Locator {
    return this.page.getByRole('link').filter({ has: this.page.getByRole('heading', { name, exact: true }) });
  }

  /** Clicks the card heading, not the card centre: the card also contains a Compare button. */
  async openProduct(name: string): Promise<void> {
    await this.productCard(name).getByRole('heading', { name, exact: true }).click();
  }
}
