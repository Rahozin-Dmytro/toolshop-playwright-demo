import type { Locator, Page, Response } from '@playwright/test';
import { AddressFormComponent } from '../components/AddressFormComponent';
import type { RegistrationForm } from '../data/registration';

/**
 * Customer registration at `/auth/register`. Field errors show only after a submit; the form posts to POST /users/register
 * and, on success, reloads the app on `/auth/login` without a message and without signing the customer in.
 */
export class RegisterPage {
  readonly heading: Locator;
  readonly firstName: Locator;
  readonly lastName: Locator;
  /** Plain text input, format `YYYY-MM-DD`. */
  readonly dob: Locator;
  readonly address: AddressFormComponent;
  readonly phone: Locator;
  readonly email: Locator;
  readonly password: Locator;
  readonly submitButton: Locator;
  /** Client-side messages under the fields, in form order: first name … password. One block can hold several messages. */
  readonly fieldErrors: Locator;
  /** Messages returned by the API (409 duplicate email, 422 age or length rules), joined in one block. */
  readonly registerError: Locator;

  constructor(private readonly page: Page) {
    const form = page.getByTestId('register-form');
    this.heading = page.getByRole('heading', { name: 'Customer registration', level: 3 });
    this.firstName = form.getByRole('textbox', { name: 'First name' });
    this.lastName = form.getByRole('textbox', { name: 'Last name' });
    // The label text is "Date of Birth *".
    this.dob = form.getByRole('textbox', { name: 'Date of Birth' });
    this.address = new AddressFormComponent(page, form);
    this.phone = form.getByRole('textbox', { name: 'Phone' });
    this.email = form.getByRole('textbox', { name: 'Email address' });
    this.password = form.getByRole('textbox', { name: 'Password', exact: true });
    this.submitButton = form.getByRole('button', { name: 'Register' });
    this.fieldErrors = form.getByTestId(
      /^(first-name|last-name|dob|country|postal_code|house_number|street|city|state|phone|email|password)-error$/,
    );
    this.registerError = page.getByTestId('register-error');
  }

  async open(): Promise<void> {
    await this.page.goto('/auth/register');
  }

  /** Fills every field. Street, city and state come from the postcode lookup, which this waits for. */
  async fillForm(form: RegistrationForm): Promise<void> {
    await this.firstName.fill(form.firstName);
    await this.lastName.fill(form.lastName);
    await this.dob.fill(form.dob);
    await this.address.fillAndLookUp(form.address);
    await this.phone.fill(form.phone);
    await this.email.fill(form.email);
    await this.password.fill(form.password);
  }

  async submit(): Promise<void> {
    await this.submitButton.click();
  }

  /** Fills, submits and resolves with the POST /users/register response (status only: a 201 reloads the page). */
  async registerAndWaitForResponse(form: RegistrationForm): Promise<Response> {
    await this.fillForm(form);
    const response = this.page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith('/users/register'),
    );
    await this.submit();
    return response;
  }
}
