import type { PaymentMethod } from '../api/types';
import { expirationDate } from './dates';
import { uniqueId } from './unique';

/** What the customer enters on the payment step, per method. Synthetic values that pass the app's format rules. */
export type Payment =
  | { method: 'bank-transfer'; bankName: string; accountName: string; accountNumber: string }
  | { method: 'cash-on-delivery' }
  | { method: 'credit-card'; cardNumber: string; expirationDate: string; cvv: string; cardHolderName: string }
  | { method: 'buy-now-pay-later'; installments: '3' | '6' | '9' | '12' }
  | { method: 'gift-card'; giftCardNumber: string; validationCode: string };

/** Only the digits of a value, e.g. of a card number as stored or returned (`1111-2222-…` → `11112222…`). */
export function digitsOf(value: string): string {
  return value.replace(/\D/g, '');
}

/** Valid details for the method; override a field to make it invalid. */
export function buildPayment<M extends PaymentMethod>(
  method: M,
  overrides: Partial<Extract<Payment, { method: M }>> = {},
): Extract<Payment, { method: M }> {
  const defaults: { [K in PaymentMethod]: Extract<Payment, { method: K }> } = {
    'bank-transfer': {
      method: 'bank-transfer',
      bankName: 'Test Bank',
      accountName: 'Auto Tester',
      accountNumber: '123456789',
    },
    'cash-on-delivery': { method: 'cash-on-delivery' },
    'credit-card': {
      method: 'credit-card',
      cardNumber: '1111-2222-3333-4444',
      expirationDate: expirationDate(12),
      cvv: '123',
      cardHolderName: 'Auto Tester',
    },
    'buy-now-pay-later': { method: 'buy-now-pay-later', installments: '6' },
    // 12 hex characters + 4 letters = exactly 16 letters and digits.
    'gift-card': { method: 'gift-card', giftCardNumber: `${uniqueId()}QAGC`, validationCode: 'QA42' },
  };
  return { ...defaults[method], ...overrides };
}
