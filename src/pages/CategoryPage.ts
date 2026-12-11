import type { Locator, Page } from '@playwright/test';
import { CatalogFiltersComponent } from '../components/CatalogFiltersComponent';
import { HeaderComponent } from '../components/HeaderComponent';
import { ProductGridComponent, waitForProductList } from '../components/ProductGridComponent';

/**
 * Category page `/category/<slug>`, opened from the header Categories menu. Lists the category and its subcategories
 * with no price range (products above $100 included), no search box and no slider.
 */
export class CategoryPage {
  readonly header: HeaderComponent;
  readonly products: ProductGridComponent;
  readonly filters: CatalogFiltersComponent;
  /** "Category: <name>" */
  readonly heading: Locator;

  constructor(private readonly page: Page) {
    this.header = new HeaderComponent(page);
    this.products = new ProductGridComponent(page);
    this.filters = new CatalogFiltersComponent(page);
    this.heading = page.getByRole('heading', { level: 2, name: /^Category: / });
  }

  /** Slug as in the header links: `hand-tools`, `power-tools`, `other`. Resolves once the list has answered. */
  async open(slug: string): Promise<void> {
    const loaded = waitForProductList(this.page, `"by_category_slug":"${slug}"`);
    await this.page.goto(`/category/${slug}`);
    await loaded;
  }
}
