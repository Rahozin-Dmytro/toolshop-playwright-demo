import type { Locator, Page } from '@playwright/test';
import { HeaderComponent } from '../components/HeaderComponent';
import { ToastComponent } from '../components/ToastComponent';

/** Cart: step 1 of the checkout wizard at `/checkout`. */
export class CartPage {
  readonly header: HeaderComponent;
  readonly toast: ToastComponent;
  readonly rows: Locator;
  readonly cartTotal: Locator;
  /** Shown only when a discount applies: the sum before discounts. */
  readonly subtotal: Locator;
  /** "- $x.xx", shown only when the cart has a rental and a product (15%). */
  readonly discount: Locator;
  /** "- $x.xx", shown only when more than half of the units have CO₂ rating A or B (5%). */
  readonly ecoDiscount: Locator;
  /** Shown after the last item is removed; a tab that never had a cart shows nothing instead. */
  readonly emptyCartMessage: Locator;
  /** Leads to checkout step 2; every step has a button with the same name, so it is located by test id. */
  readonly proceedButton: Locator;

  constructor(private readonly page: Page) {
    this.header = new HeaderComponent(page);
    this.toast = new ToastComponent(page);
    this.rows = page.getByRole('row');
    this.cartTotal = page.getByTestId('cart-total');
    this.subtotal = page.getByTestId('cart-subtotal');
    this.discount = page.getByTestId('cart-discount');
    this.ecoDiscount = page.getByTestId('cart-eco-discount');
    this.emptyCartMessage = page.getByText('The cart is empty. Nothing to display.');
    this.proceedButton = page.getByTestId('proceed-1');
  }

  async open(): Promise<void> {
    await this.page.goto('/checkout');
  }

  async proceedToCheckout(): Promise<void> {
    await this.proceedButton.click();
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

  /** The remove button has no role, accessible name or data-test (icon-only <a> without href, TS-010): its class is the only hook. */
  removeButton(productName: string): Locator {
    return this.row(productName).locator('a.btn-danger');
  }

  async remove(productName: string): Promise<void> {
    await this.removeButton(productName).click();
  }
}
