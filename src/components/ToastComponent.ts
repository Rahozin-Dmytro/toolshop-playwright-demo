import type { Locator, Page } from '@playwright/test';

/** Pop-up notifications (top right). Each one disappears by itself after about 5 seconds. */
export class ToastComponent {
  constructor(private readonly page: Page) {}

  /** The toast element carries role="alert" and its text as aria-label. */
  message(text: string): Locator {
    return this.page.getByRole('alert', { name: text, exact: true });
  }
}
