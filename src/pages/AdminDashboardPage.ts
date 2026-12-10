import type { Locator, Page } from '@playwright/test';

/** Admin dashboard at `/admin/dashboard`, where an admin lands after signing in. Admins only. */
export class AdminDashboardPage {
  /** "Sales over the years". */
  readonly heading: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1 });
  }

  async open(): Promise<void> {
    await this.page.goto('/admin/dashboard');
  }
}
