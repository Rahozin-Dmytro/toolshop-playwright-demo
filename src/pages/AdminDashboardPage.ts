import type { Locator, Page } from '@playwright/test';
import { HeaderComponent } from '../components/HeaderComponent';

/** Admin dashboard at `/admin/dashboard`, where an admin lands after signing in. Admins only. */
export class AdminDashboardPage {
  readonly header: HeaderComponent;
  /** "Sales over the years". */
  readonly heading: Locator;

  constructor(private readonly page: Page) {
    this.header = new HeaderComponent(page);
    this.heading = page.getByRole('heading', { level: 1 });
  }

  async open(): Promise<void> {
    await this.page.goto('/admin/dashboard');
  }
}
