import type { Locator, Page } from '@playwright/test';
import { HeaderComponent } from '../components/HeaderComponent';
import { ToastComponent } from '../components/ToastComponent';

/** Product details at `/product/{id}`. */
export class ProductPage {
  readonly header: HeaderComponent;
  readonly toast: ToastComponent;
  readonly productName: Locator;
  /** Number only, e.g. "14.15": the currency sign is outside this element. */
  readonly unitPrice: Locator;
  /** Products only; a rental has the duration slider instead. */
  readonly quantityInput: Locator;
  readonly addToCartButton: Locator;
  /** Rentals only: "per hour" after the unit price. */
  readonly rentalPriceUnit: Locator;
  /** Rentals only: "Duration (<n> hour(s))" above the duration slider. */
  readonly rentalDuration: Locator;

  constructor(page: Page) {
    this.header = new HeaderComponent(page);
    this.toast = new ToastComponent(page);
    this.productName = page.getByRole('heading', { level: 1 });
    this.unitPrice = page.getByTestId('unit-price');
    this.quantityInput = page.getByRole('spinbutton', { name: 'Quantity' });
    this.addToCartButton = page.getByRole('button', { name: 'Add to cart' });
    this.rentalPriceUnit = page.getByText('per hour', { exact: true });
    this.rentalDuration = page.getByText(/^Duration \(\d+ hour\(s\)\)$/);
  }

  async addToCart(quantity: number): Promise<void> {
    await this.quantityInput.fill(String(quantity));
    await this.addToCartButton.click();
  }
}
