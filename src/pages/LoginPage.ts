import type { Locator, Page, Response } from '@playwright/test';
import type { Credentials } from '../api/types';
import { HeaderComponent } from '../components/HeaderComponent';

/** Sign-in form at `/auth/login`. Validation runs on submit only. */
export class LoginPage {
  readonly header: HeaderComponent;
  readonly heading: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  /** Client-side messages under the fields, in form order (email, then password). */
  readonly fieldErrors: Locator;
  /** Error returned by the login API, e.g. "Invalid email or password". */
  readonly loginError: Locator;

  constructor(private readonly page: Page) {
    this.header = new HeaderComponent(page);
    this.heading = page.getByRole('heading', { name: 'Login', exact: true });
    this.emailInput = page.getByRole('textbox', { name: 'Email address' });
    // Not getByLabel('Password'): it also matches the "Forgot your Password?" link.
    this.passwordInput = page.getByRole('textbox', { name: 'Password' });
    this.submitButton = page.getByRole('button', { name: 'Login', exact: true });
    this.fieldErrors = page.getByTestId(/^(email|password)-error$/);
    this.loginError = page.getByTestId('login-error');
  }

  async open(): Promise<void> {
    await this.page.goto('/auth/login');
  }

  async login(credentials: Credentials): Promise<void> {
    await this.emailInput.fill(credentials.email);
    await this.passwordInput.fill(credentials.password);
    await this.submitButton.click();
  }

  /**
   * Submits and resolves with the POST /users/login response. Use it for repeated attempts:
   * every failure shows the same error text, so only the response proves an attempt was processed.
   */
  async loginAndWaitForResponse(credentials: Credentials): Promise<Response> {
    const response = this.page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith('/users/login'),
    );
    await this.login(credentials);
    return response;
  }
}
