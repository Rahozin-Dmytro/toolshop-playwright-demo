import type { Locator, Page } from '@playwright/test';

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
  /** Opens the menu of category pages: Hand Tools, Power Tools, Other, Special Tools (TS-053), Rentals. */
  readonly categoriesMenu: Locator;
  /** Links of the opened Categories menu. Hardcoded in the app, not loaded from the categories API (TS-053). */
  readonly categoryMenuLinks: Locator;
  private readonly root: Locator;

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
    this.categoriesMenu = root.getByRole('button', { name: 'Categories', exact: true });
    this.categoryMenuLinks = root.getByRole('list', { name: 'nav-categories' }).getByRole('link');
    this.root = root;
  }

  /** Category page by its menu label (`Power Tools`). The page loads its list after the URL changes. */
  async openCategory(label: string): Promise<void> {
    await this.categoriesMenu.click();
    await this.root.getByRole('link', { name: label, exact: true }).click();
  }

  /** Removes the token and reloads the app; the route guard then sends an account page to `/auth/login`. */
  async signOut(): Promise<void> {
    await this.userMenu.click();
    await this.signOutItem.click();
  }

  async openCart(): Promise<void> {
    await this.cartLink.click();
  }
}
