import type { ProductClient } from '../../../src/api/ProductClient';
import type { UserClient } from '../../../src/api/UserClient';
import { expect } from '../../../src/fixtures';
import type { CartLine } from '../../../src/fixtures';
import type { CartPage } from '../../../src/pages/CartPage';
import type { CheckoutPage } from '../../../src/pages/CheckoutPage';

/** Shared checkout steps for the specs in this folder. */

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
 * Steps 1-2 as the signed-in customer. Step 3 is entered only after the app has filled it from the profile: entered
 * earlier, it fetches the profile again, and that late answer overwrites the typed address (the lookup then never runs).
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
