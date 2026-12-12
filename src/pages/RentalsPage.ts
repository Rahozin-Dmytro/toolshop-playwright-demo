import type { Locator, Page } from '@playwright/test';
import {
  ProductGridComponent,
  textsInAlphabeticalOrder,
  waitForProductList,
} from '../components/ProductGridComponent';

/**
 * Rentals page `/rentals`, opened from the header Categories menu. Lists only rentals (`is_rental=true`) as wide text cards:
 * no filters, no sort, no pagination.
 */
export class RentalsPage {
  readonly heading: Locator;
  /** Same `product-<id>` test id as the catalog cards. */
  readonly cards: Locator;
  /** Rental cards have no `product-name` test id: the name is the card's heading. */
  readonly names: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1, name: 'Rentals', exact: true });
    this.cards = new ProductGridComponent(page).cards;
    this.names = this.cards.getByRole('heading', { level: 5 });
  }

  /** Resolves once the list of rentals has answered. */
  async open(): Promise<void> {
    const loaded = waitForProductList(this.page, '"is_rental":"true"');
    await this.page.goto('/rentals');
    await loaded;
  }

  /** The card is a focusable block, not a link: the click goes to its heading. */
  async openRental(name: string): Promise<void> {
    await this.cards.getByRole('heading', { name, exact: true }).click();
  }

  /** Names of the shown cards in alphabetical order: the app returns rentals in no defined order. */
  async namesInAlphabeticalOrder(): Promise<string[]> {
    return textsInAlphabeticalOrder(this.names);
  }
}
