import type { Locator, Page, Response } from '@playwright/test';
import { AddressFormComponent } from '../components/AddressFormComponent';
import type { Credentials, PaymentMethod } from '../api/types';
import type { Payment } from '../data/payment';
import type { AddressLookupInput } from '../data/registration';

/** Guest details on checkout step 2. */
export interface GuestDetails {
  email: string;
  firstName: string;
  lastName: string;
}

/**
 * Checkout steps 2–4 and the order confirmation at `/checkout` (step 1, the cart, is `CartPage`).
 * All steps are in the DOM at once; inactive ones are hidden, so role locators find only the active step.
 */
export class CheckoutPage {
  // Step 2: sign in or continue as a guest.
  /** "Hello <first> <last>, you are already logged in. You can proceed to checkout." */
  readonly signedInMessage: Locator;
  readonly proceedSignedInButton: Locator;
  /** Sign-in form of step 2 (the default tab for a guest). */
  readonly signInEmail: Locator;
  readonly signInPassword: Locator;
  readonly signInButton: Locator;
  readonly guestTab: Locator;
  readonly guestEmail: Locator;
  readonly guestFirstName: Locator;
  readonly guestLastName: Locator;
  readonly guestSubmitButton: Locator;
  /** Guest form messages in form order: email, first name, last name. */
  readonly guestErrors: Locator;
  readonly guestFirstNameError: Locator;
  /** "Continuing as guest: <first> <last> (<email>)", shown once the guest form is accepted. */
  readonly guestContinuation: Locator;
  readonly proceedGuestButton: Locator;

  // Step 3: billing address.
  readonly billingAddress: AddressFormComponent;
  /**
   * Street of step 3, found while the step is still hidden. A signed-in customer's step 3 is filled from the profile
   * after the page loads; entering step 3 before that makes the app fetch the profile again and overwrite later input.
   */
  readonly prefilledStreet: Locator;
  /** Enabled only when every address field has a value. */
  readonly proceedToPaymentButton: Locator;
  /** Lookup failure on step 3, e.g. "The postal code format is not valid for the selected country." */
  readonly postcodeLookupError: Locator;

  // Step 4: payment.
  readonly paymentMethod: Locator;
  readonly bankName: Locator;
  readonly accountName: Locator;
  readonly accountNumber: Locator;
  readonly cardNumber: Locator;
  readonly expirationDate: Locator;
  readonly cvv: Locator;
  readonly cardHolderName: Locator;
  readonly monthlyInstallments: Locator;
  readonly giftCardNumber: Locator;
  readonly validationCode: Locator;
  /** First click checks the payment, the second one places the order. Disabled while a touched field is invalid. */
  readonly confirmButton: Locator;
  /** "Payment was successful" after the first Confirm. */
  readonly paymentSuccessMessage: Locator;
  readonly paymentErrorMessage: Locator;

  /** "Thanks for your order! Your invoice number is INV-….". No role or test id. */
  readonly orderConfirmation: Locator;

  private readonly paymentStep: Locator;

  constructor(private readonly page: Page) {
    this.signedInMessage = page.getByText('you are already logged in');
    this.proceedSignedInButton = page.getByTestId('proceed-2');
    const signIn = page.locator('app-login');
    this.signInEmail = signIn.getByTestId('email');
    this.signInPassword = signIn.getByTestId('password');
    this.signInButton = signIn.getByTestId('login-submit');
    this.guestTab = page.getByRole('tab', { name: 'Continue as Guest' });
    // Test ids: the guest email label "Email address *" is close to the sign-in form's email label on the same step.
    this.guestEmail = page.getByTestId('guest-email');
    this.guestFirstName = page.getByTestId('guest-first-name');
    this.guestLastName = page.getByTestId('guest-last-name');
    this.guestSubmitButton = page.getByRole('button', { name: 'Continue as Guest' });
    this.guestErrors = page.getByTestId(/^guest-(email|first-name|last-name)-error$/);
    this.guestFirstNameError = page.getByTestId('guest-first-name-error');
    this.guestContinuation = page.getByText('Continuing as guest:');
    this.proceedGuestButton = page.getByTestId('proceed-2-guest');

    // The step components have no role or test id; their Angular element names are stable hooks.
    this.billingAddress = new AddressFormComponent(page, page.locator('app-address'));
    this.prefilledStreet = page
      .locator('app-address')
      .getByRole('textbox', { name: 'Street', includeHidden: true });
    this.proceedToPaymentButton = page.getByTestId('proceed-3');
    this.postcodeLookupError = page.locator('app-address').getByTestId('postcode-lookup-error');

    const payment = page.locator('app-payment');
    this.paymentStep = payment;
    this.paymentMethod = payment.getByRole('combobox', { name: 'Payment Method' });
    this.bankName = payment.getByRole('textbox', { name: 'Bank Name' });
    this.accountName = payment.getByRole('textbox', { name: 'Account Name' });
    this.accountNumber = payment.getByRole('textbox', { name: 'Account Number' });
    this.cardNumber = payment.getByRole('textbox', { name: 'Credit Card Number' });
    this.expirationDate = payment.getByRole('textbox', { name: 'Expiration Date' });
    this.cvv = payment.getByRole('textbox', { name: 'CVV' });
    this.cardHolderName = payment.getByRole('textbox', { name: 'Card Holder Name' });
    this.monthlyInstallments = payment.getByRole('combobox', { name: 'Monthly Installments' });
    this.giftCardNumber = payment.getByRole('textbox', { name: 'Gift Card Number' });
    this.validationCode = payment.getByRole('textbox', { name: 'Validation Code' });
    this.confirmButton = payment.getByRole('button', { name: 'Confirm' });
    this.paymentSuccessMessage = payment.getByTestId('payment-success-message');
    this.paymentErrorMessage = payment.getByTestId('payment-error-message');

    this.orderConfirmation = page.getByText('Thanks for your order!');
  }

  /** Field messages on the payment step are plain text under the field, without role or test id. */
  paymentFieldError(message: string): Locator {
    return this.paymentStep.getByText(message, { exact: true });
  }

  async proceedAsSignedIn(): Promise<void> {
    await this.proceedSignedInButton.click();
  }

  /** Signs in on step 2 (resolves with the POST /users/login response); the step then greets the customer. */
  async signIn(credentials: Credentials): Promise<Response> {
    const response = this.page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith('/users/login'),
    );
    await this.signInEmail.fill(credentials.email);
    await this.signInPassword.fill(credentials.password);
    await this.signInButton.click();
    return response;
  }

  /** Fills the guest form and submits it, without moving on (use when the form may be rejected). */
  async submitGuestDetails(guest: GuestDetails): Promise<void> {
    await this.openGuestForm();
    await this.guestEmail.fill(guest.email);
    await this.guestFirstName.fill(guest.firstName);
    await this.guestLastName.fill(guest.lastName);
    await this.guestSubmitButton.click();
  }

  async openGuestForm(): Promise<void> {
    await this.guestTab.click();
  }

  /** Opens the guest tab, submits the details (no API call) and moves on to the billing address. */
  async proceedAsGuest(guest: GuestDetails): Promise<void> {
    await this.submitGuestDetails(guest);
    await this.proceedGuestButton.click();
  }

  /**
   * Street, city and state are left to the postcode lookup: the server rejects an order whose city or state
   * does not match the lookup for the country and postal code.
   */
  async enterBillingAddress(address: AddressLookupInput): Promise<void> {
    await this.billingAddress.fillAndLookUp(address);
    await this.proceedToPaymentButton.click();
  }

  /** Selects only the method, leaving its details untouched. */
  async selectPaymentMethod(method: PaymentMethod): Promise<void> {
    await this.paymentMethod.selectOption(method);
  }

  /** Selects the method and types its details. Each field is left with Tab: the form validates on blur. */
  async choosePayment(payment: Payment): Promise<void> {
    await this.paymentMethod.selectOption(payment.method);
    switch (payment.method) {
      case 'bank-transfer':
        await this.fillAndLeave(this.bankName, payment.bankName);
        await this.fillAndLeave(this.accountName, payment.accountName);
        await this.fillAndLeave(this.accountNumber, payment.accountNumber);
        break;
      case 'credit-card':
        await this.fillAndLeave(this.cardNumber, payment.cardNumber);
        await this.fillAndLeave(this.expirationDate, payment.expirationDate);
        await this.fillAndLeave(this.cvv, payment.cvv);
        await this.fillAndLeave(this.cardHolderName, payment.cardHolderName);
        break;
      case 'buy-now-pay-later':
        await this.monthlyInstallments.selectOption(payment.installments);
        break;
      case 'gift-card':
        await this.fillAndLeave(this.giftCardNumber, payment.giftCardNumber);
        await this.fillAndLeave(this.validationCode, payment.validationCode);
        break;
      case 'cash-on-delivery':
        break;
    }
  }

  /** First Confirm: resolves with the POST /payment/check response. */
  async checkPayment(): Promise<Response> {
    const response = this.page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith('/payment/check'),
    );
    await this.confirmButton.click();
    return response;
  }

  /** Second Confirm: resolves with the POST /invoices (signed in) or POST /invoices/guest response. */
  async placeOrder(): Promise<Response> {
    const response = this.page.waitForResponse(
      (r) => r.request().method() === 'POST' && /\/invoices(\/guest)?$/.test(r.url()),
    );
    await this.confirmButton.click();
    return response;
  }

  private async fillAndLeave(field: Locator, value: string): Promise<void> {
    await field.fill(value);
    await field.press('Tab');
  }
}
