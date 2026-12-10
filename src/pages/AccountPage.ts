import type { Locator, Page } from '@playwright/test';

/** Customer overview at `/account`, where a customer lands after signing in. Customers only. */
export class AccountPage {
  /** "My account". */
  readonly heading: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1 });
  }

  async open(): Promise<void> {
    await this.page.goto('/account');
  }
}
