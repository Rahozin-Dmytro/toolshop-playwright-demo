import type { ProductClient } from '../../../src/api/ProductClient';
import type { Invoice } from '../../../src/api/types';
import type { UserClient } from '../../../src/api/UserClient';
import { expect } from '../../../src/fixtures';
import type { CartLine } from '../../../src/fixtures';
import type { CartPage } from '../../../src/pages/CartPage';
import type { CheckoutPage } from '../../../src/pages/CheckoutPage';
import type { Payment } from '../../../src/data/payment';

// Seeded catalog, in stock. "Pliers" alone is another product: exact names matter.
export const PRODUCT = 'Combination Pliers';
export const CART: CartLine[] = [{ name: PRODUCT, quantity: 1 }];
export const CART_TOTAL = 14.15;
const SEEDED_STOCK = 25;

/** Step 1: the seeded cart is shown with its total, then the wizard moves on to step 2. */
export async function openCartAndProceed(cartPage: CartPage, total = `$${CART_TOTAL}`): Promise<void> {
  await cartPage.open();
  await expect(cartPage.cartTotal).toHaveText(total);
  await cartPage.proceedToCheckout();
}

/**
 * Every order takes its products from stock, and the app never checks stock: without a refill, repeated runs sell a
 * product out, and specs that add it through the UI (cart) find it disabled. Refilled to the seeded 25 before each
 * order, so parallel orders cannot take it to zero.
 */
export async function refillStock(
  productClient: ProductClient,
  adminToken: string,
  names: string[] = [PRODUCT],
): Promise<void> {
  for (const name of names) {
    const product = await productClient.findByName(name);
    await productClient.setStockAndParse(product.id, SEEDED_STOCK, adminToken);
  }
}

/** Street of the seeded customer's profile, the value the address step is prefilled with. */
export async function profileStreet(userClient: UserClient, token: string): Promise<string> {
  const street = (await userClient.meAndParse(token)).address?.street;
  if (!street)
    throw new Error('The seeded customer has no street in the profile: the prefill cannot be awaited.');
  return street;
}

/**
 * Steps 1-2 as the signed-in customer, then waits until step 3 is prefilled from the profile (see CheckoutPage.prefilledStreet).
 */
export async function proceedAsCustomer(
  cartPage: CartPage,
  checkoutPage: CheckoutPage,
  street: string,
  total = `$${CART_TOTAL}`,
): Promise<void> {
  await openCartAndProceed(cartPage, total);
  await expect(checkoutPage.signedInMessage).toBeVisible();
  await expect(checkoutPage.prefilledStreet).toHaveValue(street);
  await checkoutPage.proceedAsSignedIn();
}

/** Step 4: pays with the given details and returns the invoice the app created (POST /invoices, 201). */
export async function payAndPlaceOrder(checkoutPage: CheckoutPage, payment: Payment): Promise<Invoice> {
  await checkoutPage.choosePayment(payment);
  await checkoutPage.checkPayment();
  await expect(checkoutPage.paymentSuccessMessage).toHaveText('Payment was successful');
  const response = await checkoutPage.placeOrder();
  expect(response.status()).toBe(201);
  return (await response.json()) as Invoice;
}
