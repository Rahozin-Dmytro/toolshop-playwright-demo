import type { Locator, Page } from '@playwright/test';

/** Top navigation shown on every page. */
export class HeaderComponent {
  /** Guest only. */
  readonly signInLink: Locator;
  /** Signed-in only. Its name is the user's full name, so it is located by test id. */
  readonly userMenu: Locator;
  /** `<a>` without href (no link role); rendered inside the opened user menu. */
  readonly signOutItem: Locator;
  /** Not rendered at all while the cart is empty. */
  readonly cartLink: Locator;
  /** Total quantity of items in the cart; not rendered while the cart is empty. */
  readonly cartQuantity: Locator;

  constructor(page: Page) {
    // Some pages have a second navigation (pagination); the header is the one with the main menu.
    const root = page
      .getByRole('navigation')
      .filter({ has: page.getByRole('menubar', { name: 'Main menu' }) });
    this.signInLink = root.getByRole('link', { name: 'Sign in', exact: true });
    this.userMenu = root.getByTestId('nav-menu');
    this.signOutItem = root.getByTestId('nav-sign-out');
    this.cartLink = root.getByRole('link', { name: 'cart', exact: true });
    this.cartQuantity = root.getByTestId('cart-quantity');
  }

  async openCart(): Promise<void> {
    await this.cartLink.click();
  }

  async signOut(): Promise<void> {
    await this.userMenu.click();
    await this.signOutItem.click();
  }
}
