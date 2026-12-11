import type { ValidationError } from '../../../src/api/types';
import { expirationDate } from '../../../src/data/dates';
import { toPaymentDetails } from '../../../src/data/order';
import { buildPayment, type Payment } from '../../../src/data/payment';
import { expect, knownBug, test, testCase } from '../../../src/fixtures';

const SUCCESS = { message: 'Payment was successful' };

/** One invalid card field per case; the error key the API reports for it. */
const INVALID_CARD_FIELDS: { condition: string; payment: Payment; errorKey: string }[] = [
  {
    condition: 'the card number has no dashes',
    payment: buildPayment('credit-card', { cardNumber: '1111222233334444' }),
    errorKey: 'payment_details.credit_card_number',
  },
  {
    condition: 'the CVV has 2 digits',
    payment: buildPayment('credit-card', { cvv: '12' }),
    errorKey: 'payment_details.cvv',
  },
  {
    condition: 'the CVV has 5 digits',
    payment: buildPayment('credit-card', { cvv: '12345' }),
    errorKey: 'payment_details.cvv',
  },
  {
    condition: 'the card holder name has a digit',
    payment: buildPayment('credit-card', { cardHolderName: 'Auto Tester 2' }),
    errorKey: 'payment_details.card_holder_name',
  },
];

test.describe('Payment check API', { tag: ['@api', '@regression'] }, () => {
  test.fixme(
    'should refuse the payment when the method is unknown',
    { annotation: [testCase('PAY-13'), knownBug('TS-036')] },
    async ({ paymentClient }) => {
      const response = await paymentClient.check({ payment_method: 'bitcoin', payment_details: {} });

      expect(response.status()).toBe(422);
      expect(Object.keys(((await response.json()) as ValidationError).errors)).toEqual(['payment_method']);
    },
  );

  test.fixme(
    'should refuse the payment when the installment plan is not offered',
    { annotation: [testCase('PAY-14'), knownBug('TS-036')] },
    async ({ paymentClient }) => {
      const response = await paymentClient.check({
        payment_method: 'buy-now-pay-later',
        payment_details: { monthly_installments: '5' },
      });

      expect(response.status()).toBe(422);
      expect(Object.keys(((await response.json()) as ValidationError).errors)).toEqual([
        'payment_details.monthly_installments',
      ]);
    },
  );

  test(
    'should accept the payment when the installment plan is offered',
    { annotation: testCase('PAY-15') },
    async ({ paymentClient }) => {
      const payment = buildPayment('buy-now-pay-later', { installments: '6' });

      const response = await paymentClient.check({
        payment_method: payment.method,
        payment_details: toPaymentDetails(payment),
      });

      expect(response.status()).toBe(200);
      expect(await response.json()).toEqual(SUCCESS);
    },
  );

  test(
    'should refuse the payment when the card expired last month',
    { annotation: testCase('PAY-16') },
    async ({ paymentClient }) => {
      const payment = buildPayment('credit-card', { expirationDate: expirationDate(-1) });

      const response = await paymentClient.check({
        payment_method: payment.method,
        payment_details: toPaymentDetails(payment),
      });

      expect(response.status()).toBe(422);
      expect(((await response.json()) as ValidationError).errors).toEqual({
        'payment_details.expiration_date': [
          'The payment details.expiration date field must be a date after today.',
        ],
      });
    },
  );

  for (const { condition, payment, errorKey } of INVALID_CARD_FIELDS) {
    test(
      `should refuse the payment when ${condition}`,
      { annotation: testCase('PAY-17') },
      async ({ paymentClient }) => {
        const response = await paymentClient.check({
          payment_method: payment.method,
          payment_details: toPaymentDetails(payment),
        });

        expect(response.status()).toBe(422);
        expect(Object.keys(((await response.json()) as ValidationError).errors)).toEqual([errorKey]);
      },
    );
  }
});
