import type { Locator, Page } from '@playwright/test';
import { waitForProductList } from './ProductGridComponent';

/** Labels of the sort select, in the order the app lists them. */
export type SortOption =
  | 'Name (A - Z)'
  | 'Name (Z - A)'
  | 'Price (High - Low)'
  | 'Price (Low - High)'
  | 'CO₂ Rating (A - E)'
  | 'CO₂ Rating (E - A)';

/**
 * Sort select and the category, brand and eco checkboxes, shared by the catalog (`/`) and the category pages.
 * Every action resolves once the list request it sends has answered.
 */
export class CatalogFiltersComponent {
  /** By test id: the select is named `sort` on `/`, but has no accessible name on the category pages. */
  readonly sortSelect: Locator;
  readonly ecoFriendly: Locator;

  constructor(private readonly page: Page) {
    this.sortSelect = page.getByTestId('sort');
    this.ecoFriendly = page.getByRole('checkbox', { name: 'Show only eco-friendly products', exact: true });
  }

  /**
   * Category or brand checkbox by its exact label (`Hammer`, `Power Tools`, `MightyCraft Hardware`). Page-wide, not
   * scoped: category pages have no `Categories`/`Brands` groups, and the labels are unique on both pages.
   */
  checkbox(label: string): Locator {
    return this.page.getByRole('checkbox', { name: label, exact: true });
  }

  async sortBy(option: SortOption): Promise<void> {
    const loaded = waitForProductList(this.page, '"sort":');
    await this.sortSelect.selectOption({ label: option });
    await loaded;
  }

  /** A parent category also checks its subcategories and sends all their ids in one request. */
  async check(label: string): Promise<void> {
    const loaded = waitForProductList(this.page);
    await this.checkbox(label).check();
    await loaded;
  }

  async uncheck(label: string): Promise<void> {
    const loaded = waitForProductList(this.page);
    await this.checkbox(label).uncheck();
    await loaded;
  }

  async showOnlyEcoFriendly(): Promise<void> {
    const loaded = waitForProductList(this.page, '"eco_friendly":"true"');
    await this.ecoFriendly.check();
    await loaded;
  }
}
