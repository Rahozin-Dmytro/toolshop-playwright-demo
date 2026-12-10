import type { Locator, Page } from '@playwright/test';
import { HeaderComponent } from '../components/HeaderComponent';
import { ToastComponent } from '../components/ToastComponent';

/** Cart: step 1 of the checkout wizard at `/checkout`. */
export class CartPage {
  readonly header: HeaderComponent;
  readonly toast: ToastComponent;
  readonly rows: Locator;
  readonly cartTotal: Locator;
  /** Shown after the last item is removed; a tab that never had a cart shows nothing instead. */
  readonly emptyCartMessage: Locator;

  constructor(private readonly page: Page) {
    this.header = new HeaderComponent(page);
    this.toast = new ToastComponent(page);
    this.rows = page.getByRole('row');
    this.cartTotal = page.getByTestId('cart-total');
    this.emptyCartMessage = page.getByText('The cart is empty. Nothing to display.');
  }

  async open(): Promise<void> {
    await this.page.goto('/checkout');
  }

  /** Each row's quantity input has a hidden label "Quantity for <product name>". */
  quantityInput(productName: string): Locator {
    return this.page.getByRole('spinbutton', { name: `Quantity for ${productName}`, exact: true });
  }

  row(productName: string): Locator {
    return this.rows.filter({ has: this.quantityInput(productName) });
  }

  linePrice(productName: string): Locator {
    return this.row(productName).getByTestId('line-price');
  }

  /** The app saves the new quantity on the change event, so leave the field (Tab) after typing. */
  async setQuantity(productName: string, quantity: number): Promise<void> {
    await this.quantityInput(productName).fill(String(quantity));
    await this.quantityInput(productName).press('Tab');
  }

  /** Id of the cart this tab holds. The app keeps it only in sessionStorage, so it exists after the first item is added. */
  async cartId(): Promise<string> {
    const id = await this.page.evaluate(() => window.sessionStorage.getItem('cart_id'));
    if (!id) throw new Error('This tab has no cart: sessionStorage has no cart_id.');
    return id;
  }

  async remove(productName: string): Promise<void> {
    // The remove button has no role, accessible name or data-test (icon-only <a> without href): its class is the only hook.
    await this.row(productName).locator('a.btn-danger').click();
  }
}
