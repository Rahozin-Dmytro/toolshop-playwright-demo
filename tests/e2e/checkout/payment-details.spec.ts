import { expirationDate } from '../../../src/data/dates';
import { buildPayment, type Payment } from '../../../src/data/payment';
import { VIENNA_ADDRESS } from '../../../src/data/registration';
import { expect, knownBug, test, testCase } from '../../../src/fixtures';
import { CART, proceedAsCustomer, profileStreet } from './steps';

// Payment step validation as the signed-in customer. No order is placed, so nothing is left in the database.
test.describe('Checkout payment details', () => {
  test.beforeEach(async ({ seedCart, cartPage, checkoutPage, userClient, customerToken }) => {
    const street = await profileStreet(userClient, customerToken);
    await seedCart(CART);
    await proceedAsCustomer(cartPage, checkoutPage, street);
    await checkoutPage.enterBillingAddress(VIENNA_ADDRESS);
  });

  // Every other field gets a valid value, so the message and the disabled Confirm come from the one invalid field.
  const invalidDetails: { id: string; title: string; payment: Payment; message: string }[] = [
    {
      id: 'CHK-08',
      title: 'should reject the credit card number when it has no hyphens',
      payment: buildPayment('credit-card', { cardNumber: '1111222233334444' }),
      message: 'Invalid card number format.',
    },
    {
      id: 'CHK-09',
      title: 'should reject the expiration date when it is not MM/YYYY',
      payment: buildPayment('credit-card', { expirationDate: '12/30' }),
      message: 'Invalid date format. Use MM/YYYY.',
    },
    {
      id: 'CHK-10',
      title: 'should reject the expiration date when the card has expired',
      payment: buildPayment('credit-card', { expirationDate: expirationDate(-1) }),
      message: 'Expiration date must be in the future.',
    },
    {
      id: 'CHK-11',
      title: 'should reject the CVV when it has 2 digits',
      payment: buildPayment('credit-card', { cvv: '12' }),
      message: 'CVV must be 3 or 4 digits.',
    },
    {
      id: 'CHK-12',
      title: 'should reject the bank name when it has digits',
      payment: buildPayment('bank-transfer', { bankName: 'Bank 1' }),
      message: 'Bank name can only contain letters and spaces.',
    },
    {
      id: 'CHK-13',
      title: 'should reject the account number when it has letters',
      payment: buildPayment('bank-transfer', { accountNumber: 'abcd1234' }),
      message: 'Account number must be numeric.',
    },
    {
      id: 'CHK-14',
      title: 'should reject the gift card number when it is shorter than 16 characters',
      payment: buildPayment('gift-card', { giftCardNumber: 'ABCDEFGHJK12345' }),
      message: 'Please enter a valid gift card number: exactly 16 letters and/or digits.',
    },
    {
      id: 'CHK-15',
      title: 'should reject the validation code when it is shorter than 4 characters',
      payment: buildPayment('gift-card', { validationCode: 'AB1' }),
      message: 'Please enter a valid validation code: exactly 4 letters and/or digits.',
    },
    {
      id: 'CHK-28',
      title: 'should reject the expiration date when the month is 13',
      payment: buildPayment('credit-card', { expirationDate: '13/2030' }),
      message: 'Invalid date format. Use MM/YYYY.',
    },
    {
      id: 'CHK-29',
      title: 'should reject the expiration date when the month is 00',
      payment: buildPayment('credit-card', { expirationDate: '00/2030' }),
      message: 'Invalid date format. Use MM/YYYY.',
    },
    {
      id: 'CHK-31',
      title: 'should reject the CVV when it has 5 digits',
      payment: buildPayment('credit-card', { cvv: '12345' }),
      message: 'CVV must be 3 or 4 digits.',
    },
    {
      id: 'CHK-32',
      title: 'should reject the CVV when it has letters',
      payment: buildPayment('credit-card', { cvv: 'abc' }),
      message: 'CVV must be 3 or 4 digits.',
    },
    {
      id: 'CHK-33',
      title: 'should reject the credit card number when it has letters',
      payment: buildPayment('credit-card', { cardNumber: 'abcd-efgh-ijkl-mnop' }),
      message: 'Invalid card number format.',
    },
    {
      id: 'CHK-34',
      title: 'should reject the credit card number when it has 12 digits',
      payment: buildPayment('credit-card', { cardNumber: '1111-2222-3333' }),
      message: 'Invalid card number format.',
    },
    {
      id: 'CHK-35',
      title: 'should reject the gift card number when it has a hyphen',
      payment: buildPayment('gift-card', { giftCardNumber: 'ABCD-234EFGH5678' }),
      message: 'Please enter a valid gift card number: exactly 16 letters and/or digits.',
    },
    {
      id: 'CHK-36',
      title: 'should reject the validation code when it has a symbol',
      payment: buildPayment('gift-card', { validationCode: 'A!12' }),
      message: 'Please enter a valid validation code: exactly 4 letters and/or digits.',
    },
    {
      id: 'CHK-37',
      title: 'should reject the account number when it has a hyphen',
      payment: buildPayment('bank-transfer', { accountNumber: '1234-5678' }),
      message: 'Account number must be numeric.',
    },
    {
      id: 'CHK-38',
      title: 'should reject the account name when it has a symbol',
      payment: buildPayment('bank-transfer', { accountName: 'Auto@Tester' }),
      message: 'Account name can contain letters, numbers, spaces, periods, apostrophes, and hyphens.',
    },
  ];

  for (const { id, title, payment, message } of invalidDetails) {
    test(title, { tag: ['@regression'], annotation: testCase(id) }, async ({ checkoutPage }) => {
      await checkoutPage.choosePayment(payment);

      await expect(checkoutPage.paymentFieldError(message)).toBeVisible();
      await expect(checkoutPage.confirmButton).toBeDisabled();
    });
  }

  test.fixme(
    'should accept the card when it expires this month',
    { tag: ['@regression'], annotation: [testCase('CHK-26'), knownBug('TS-045')] },
    async ({ checkoutPage }) => {
      await checkoutPage.choosePayment(buildPayment('credit-card', { expirationDate: expirationDate(0) }));
      await checkoutPage.checkPayment();

      // A card is valid until the end of its month, but the server rejects the current month.
      await expect(checkoutPage.paymentSuccessMessage).toHaveText('Payment was successful');
    },
  );

  const acceptedCards: { id: string; title: string; payment: Payment }[] = [
    {
      id: 'CHK-27',
      title: 'should accept the card when it expires next month',
      payment: buildPayment('credit-card', { expirationDate: expirationDate(1) }),
    },
    {
      id: 'CHK-30',
      title: 'should accept the CVV when it has 4 digits',
      payment: buildPayment('credit-card', { cvv: '1234' }),
    },
  ];

  // Only the first Confirm (payment check) is clicked: the second one would place an order.
  for (const { id, title, payment } of acceptedCards) {
    test(title, { tag: ['@regression'], annotation: testCase(id) }, async ({ checkoutPage }) => {
      await checkoutPage.choosePayment(payment);
      await checkoutPage.checkPayment();

      await expect(checkoutPage.paymentSuccessMessage).toHaveText('Payment was successful');
    });
  }

  test(
    'should keep Confirm disabled when no payment method is chosen',
    { tag: ['@regression'], annotation: testCase('CHK-39') },
    async ({ checkoutPage }) => {
      await expect(checkoutPage.paymentMethod).toBeVisible();

      await expect(checkoutPage.confirmButton).toBeDisabled();
    },
  );

  test.fixme(
    'should keep Confirm disabled when no installments are chosen',
    { tag: ['@regression'], annotation: [testCase('CHK-40'), knownBug('TS-027')] },
    async ({ checkoutPage }) => {
      await checkoutPage.selectPaymentMethod('buy-now-pay-later');
      await expect(checkoutPage.monthlyInstallments).toBeVisible();

      await expect(checkoutPage.confirmButton).toBeDisabled();
    },
  );

  test.fixme(
    'should keep Confirm disabled when the credit card fields are empty',
    { tag: ['@regression'], annotation: [testCase('CHK-16'), knownBug('TS-027')] },
    async ({ checkoutPage }) => {
      await checkoutPage.choosePayment(
        buildPayment('credit-card', { cardNumber: '', expirationDate: '', cvv: '', cardHolderName: '' }),
      );
      // Anchor: the credit card fields have rendered.
      await expect(checkoutPage.cardNumber).toBeVisible();

      // The API requires all four fields, and the form disables Confirm for any other invalid detail.
      await expect(checkoutPage.confirmButton).toBeDisabled();
    },
  );
});
