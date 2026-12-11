import { buildPayment } from '../../../src/data/payment';
import { VIENNA_ADDRESS } from '../../../src/data/registration';
import { expect, knownBug, test, testCase } from '../../../src/fixtures';
import type { CartLine } from '../../../src/fixtures';
import { CART, payAndPlaceOrder, proceedAsCustomer, profileStreet, refillStock } from '../checkout/steps';

// Seeded: Wood Saw $12.18 and Combination Pliers $14.15; half of the units are eco-friendly, so no discount applies.
const TWO_PRODUCTS_CART: CartLine[] = [
  { name: 'Wood Saw', quantity: 1 },
  { name: 'Combination Pliers', quantity: 2 },
];
const TWO_PRODUCTS_TOTAL = 40.48; // 12.18 + 2 x 14.15

// Orders cannot be deleted (and neither can a customer who has one), so orders go to the seeded customer
// (the `role` fixture default), like in the checkout specs.
test.describe('Order storage', () => {
  test(
    'should store the order with the amounts shown in the cart when the order is placed',
    { tag: ['@regression', '@db'], annotation: testCase('DB-01') },
    async ({
      seedCart,
      cartPage,
      checkoutPage,
      userClient,
      customerToken,
      productClient,
      adminToken,
      db,
    }) => {
      const street = await profileStreet(userClient, customerToken);
      await refillStock(
        productClient,
        adminToken,
        TWO_PRODUCTS_CART.map((line) => line.name),
      );
      await seedCart(TWO_PRODUCTS_CART);

      await test.step('Check the total shown in the cart', async () => {
        await cartPage.open();
        await expect(cartPage.cartTotal).toHaveText(`$${TWO_PRODUCTS_TOTAL}`);
      });

      const invoice = await test.step('Place the order by cash on delivery', async () => {
        await proceedAsCustomer(cartPage, checkoutPage, street, `$${TWO_PRODUCTS_TOTAL}`);
        await checkoutPage.enterBillingAddress(VIENNA_ADDRESS);
        return payAndPlaceOrder(checkoutPage, buildPayment('cash-on-delivery'));
      });

      await test.step('Check the stored amounts and items', async () => {
        const totals = await db.invoiceTotals(invoice.id);
        expect(totals.total).toBe(TWO_PRODUCTS_TOTAL);
        expect(totals.subtotal).toBe(totals.itemsSum);
        expect(await db.invoiceLines(invoice.id)).toEqual(
          [...TWO_PRODUCTS_CART]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((line) => ({ productName: line.name, quantity: line.quantity })),
        );
      });
    },
  );

  test.fixme(
    'should not store the full card number and the CVV when an order is paid by credit card',
    { tag: ['@regression', '@db'], annotation: [testCase('DB-04'), knownBug('TS-029')] },
    async ({
      seedCart,
      cartPage,
      checkoutPage,
      userClient,
      customerToken,
      productClient,
      adminToken,
      db,
    }) => {
      const payment = buildPayment('credit-card');
      const digits = (value: string): string => value.replace(/\D/g, '');

      const invoice = await test.step('Pay the order by credit card', async () => {
        await refillStock(productClient, adminToken);
        const street = await profileStreet(userClient, customerToken);
        await seedCart(CART);
        await proceedAsCustomer(cartPage, checkoutPage, street);
        await checkoutPage.enterBillingAddress(VIENNA_ADDRESS);
        return payAndPlaceOrder(checkoutPage, payment);
      });

      await test.step('Check the stored card details', async () => {
        const stored = await db.creditCardDetailsOf(invoice.id);
        expect.soft(digits(stored.cardNumber).length).toBeLessThanOrEqual(4);
        expect.soft(stored.cvv ?? '').toBe('');
      });
    },
  );
});
