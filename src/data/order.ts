import type { InvoiceRequest, PaymentDetails, PostcodeLookup } from '../api/types';
import type { Payment } from './payment';

/** Seeded product, in stock, $14.15. "Pliers" alone is another product: exact names matter. */
export const ORDER_PRODUCT = 'Combination Pliers';
export const ORDER_TOTAL = 14.15;
/** Stock of every product after a seed. Orders take stock and the app never checks it, so tests refill to this. */
export const SEEDED_STOCK = 25;

/** The payment step's fields as the API's `payment_details` (snake_case keys). */
export function toPaymentDetails(payment: Payment): PaymentDetails {
  switch (payment.method) {
    case 'bank-transfer':
      return {
        bank_name: payment.bankName,
        account_name: payment.accountName,
        account_number: payment.accountNumber,
      };
    case 'cash-on-delivery':
      return {};
    case 'credit-card':
      return {
        credit_card_number: payment.cardNumber,
        expiration_date: payment.expirationDate,
        cvv: payment.cvv,
        card_holder_name: payment.cardHolderName,
      };
    case 'buy-now-pay-later':
      return { monthly_installments: payment.installments };
    case 'gift-card':
      return { gift_card_number: payment.giftCardNumber, validation_code: payment.validationCode };
  }
}

/** Body of POST /invoices: billed to the looked-up address, paid with `payment`. */
export function buildInvoiceRequest(
  cartId: string,
  address: PostcodeLookup,
  payment: Payment,
): InvoiceRequest {
  return {
    billing_street: address.street,
    billing_city: address.city,
    billing_state: address.state,
    billing_country: address.country,
    billing_postal_code: address.postcode,
    cart_id: cartId,
    payment_method: payment.method,
    payment_details: toPaymentDetails(payment),
  };
}
