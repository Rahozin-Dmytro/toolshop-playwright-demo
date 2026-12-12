import type { Invoice } from '../../../src/api/types';
import { env } from '../../../src/config/env';
import { buildPayment, type Payment } from '../../../src/data/payment';
import { VIENNA_ADDRESS } from '../../../src/data/registration';
import { buildUser } from '../../../src/data/user';
import { expect, knownBug, test, testCase } from '../../../src/fixtures';
import type { CartLine } from '../../../src/fixtures';
import {
  CART,
  CART_TOTAL,
  openCartAndProceed,
  payAndPlaceOrder,
  PRODUCT,
  proceedAsCustomer,
  profileStreet,
  refillStock,
} from './steps';

const INVOICE_NUMBER = /^INV-\d{10}$/;

// Seeded prices and CO₂ ratings: Wood Saw $12.18 (B, eco-friendly), Combination Pliers $14.15 (D),
// Excavator $136.50 (rental, E).
const WOOD_SAW = 'Wood Saw';
const EXCAVATOR = 'Excavator';
const BOTH_DISCOUNTS_CART: CartLine[] = [
  { name: WOOD_SAW, quantity: 3 },
  { name: EXCAVATOR, quantity: 1 },
];

// Orders cannot be deleted, and a customer with an order cannot be deleted either (409). Signed-in orders therefore
// go to the seeded customer (the `role` fixture default) instead of leaving an undeletable user behind on every run.
test.describe('Checkout', () => {
  test.describe('as a signed-in customer', () => {
    const orders: { id: string; title: string; payment: Payment; tag: string }[] = [
      { id: 'CHK-01', title: 'credit card', payment: buildPayment('credit-card'), tag: '@smoke' },
      { id: 'CHK-02', title: 'bank transfer', payment: buildPayment('bank-transfer'), tag: '@regression' },
      {
        id: 'CHK-03',
        title: 'cash on delivery',
        payment: buildPayment('cash-on-delivery'),
        tag: '@regression',
      },
      {
        id: 'CHK-04',
        title: 'buy now pay later',
        payment: buildPayment('buy-now-pay-later'),
        tag: '@regression',
      },
      { id: 'CHK-05', title: 'gift card', payment: buildPayment('gift-card'), tag: '@regression' },
    ];

    for (const { id, title, payment, tag } of orders) {
      test(
        `should place the order when the customer pays by ${title}`,
        { tag: [tag], annotation: testCase(id) },
        async ({
          seedCart,
          cartPage,
          checkoutPage,
          invoiceClient,
          userClient,
          customerToken,
          productClient,
          adminToken,
        }) => {
          await test.step('Open the cart and continue as the signed-in customer', async () => {
            await refillStock(productClient, adminToken);
            const street = await profileStreet(userClient, customerToken);
            await seedCart(CART);
            await proceedAsCustomer(cartPage, checkoutPage, street);
          });

          await test.step('Enter the billing address', async () => {
            await checkoutPage.enterBillingAddress(VIENNA_ADDRESS);
          });

          const invoice = await test.step(`Pay by ${title} and place the order`, () =>
            payAndPlaceOrder(checkoutPage, payment));

          await test.step('Check the confirmation and the stored order', async () => {
            expect(invoice.invoice_number).toMatch(INVOICE_NUMBER);
            await expect(checkoutPage.orderConfirmation).toHaveText(
              `Thanks for your order! Your invoice number is ${invoice.invoice_number}.`,
            );
            // By id, not by number: invoice numbers are MAX()+1 without a lock and can repeat under parallel runs (TS-035).
            const stored = await invoiceClient.getAndParse(invoice.id, customerToken);
            expect(stored.payment?.payment_method).toBe(payment.method);
            expect(stored.total).toBe(CART_TOTAL);
          });
        },
      );
    }

    test(
      'should empty the cart when the order is placed',
      { tag: ['@regression'], annotation: testCase('CHK-19') },
      async ({ seedCart, cartPage, checkoutPage, userClient, customerToken, productClient, adminToken }) => {
        await test.step('Order the cart', async () => {
          await refillStock(productClient, adminToken);
          const street = await profileStreet(userClient, customerToken);
          await seedCart(CART);
          await proceedAsCustomer(cartPage, checkoutPage, street);
          // The cart link is shown while the cart has items: the "before" state of this test.
          await expect(cartPage.header.cartLink).toBeVisible();
          await checkoutPage.enterBillingAddress(VIENNA_ADDRESS);
          await payAndPlaceOrder(checkoutPage, buildPayment('cash-on-delivery'));
        });

        await test.step('Check that the cart is gone', async () => {
          // Anchor: the confirmation has rendered.
          await expect(checkoutPage.orderConfirmation).toBeVisible();
          await expect(cartPage.header.cartLink).toBeHidden();
        });
      },
    );

    test(
      'should charge the discounted cart total when the order is placed',
      { tag: ['@regression'], annotation: testCase('CHK-25') },
      async ({
        seedCart,
        cartPage,
        checkoutPage,
        invoiceClient,
        userClient,
        customerToken,
        productClient,
        adminToken,
      }) => {
        // The cart of CHK-24: $173.04 − 15% ($25.96) − 5% eco of the rest ($7.35) = $139.73.
        const total = 139.73;

        await test.step('Open the cart with both discounts and continue', async () => {
          // Rentals have no stock to refill.
          await refillStock(productClient, adminToken, [WOOD_SAW]);
          const street = await profileStreet(userClient, customerToken);
          await seedCart(BOTH_DISCOUNTS_CART);
          await proceedAsCustomer(cartPage, checkoutPage, street, `$${total}`);
        });

        const invoice = await test.step('Enter the address and place the order', async () => {
          await checkoutPage.enterBillingAddress(VIENNA_ADDRESS);
          return payAndPlaceOrder(checkoutPage, buildPayment('cash-on-delivery'));
        });

        await test.step('Check the charged total', async () => {
          const stored = await invoiceClient.getAndParse(invoice.id, customerToken);
          expect(stored.total).toBe(total);
        });
      },
    );
  });

  // Totals on step 1. 15% when the cart has a rental and a product; then 5% eco discount when MORE than half of the
  // units have CO₂ rating A or B.
  test.describe('cart discounts', () => {
    test(
      'should not give the eco discount when exactly half of the items are eco-friendly',
      { tag: ['@regression'], annotation: testCase('CHK-21') },
      async ({ seedCart, cartPage }) => {
        await seedCart([
          { name: WOOD_SAW, quantity: 1 },
          { name: 'Combination Pliers', quantity: 1 },
        ]);
        await cartPage.open();

        await expect(cartPage.cartTotal).toHaveText('$26.33'); // $12.18 + $14.15, no discount
        await expect(cartPage.ecoDiscount).toBeHidden();
      },
    );

    test(
      'should give the 5% eco discount when more than half of the items are eco-friendly',
      { tag: ['@regression'], annotation: testCase('CHK-22') },
      async ({ seedCart, cartPage }) => {
        await seedCart([
          { name: WOOD_SAW, quantity: 2 },
          { name: 'Combination Pliers', quantity: 1 },
        ]);
        await cartPage.open();

        await expect(cartPage.subtotal).toHaveText('$38.51'); // 2 × $12.18 + $14.15
        await expect(cartPage.ecoDiscount).toHaveText('- $1.93'); // 5% of $38.51 = $1.9255
        await expect(cartPage.cartTotal).toHaveText('$36.58'); // $38.51 − $1.9255
      },
    );

    test(
      'should give the 15% discount when the cart has a rental and a product',
      { tag: ['@regression'], annotation: testCase('CHK-23') },
      async ({ seedCart, cartPage }) => {
        await seedCart([
          { name: 'Combination Pliers', quantity: 1 },
          { name: EXCAVATOR, quantity: 1 },
        ]);
        await cartPage.open();

        await expect(cartPage.subtotal).toHaveText('$150.65'); // $14.15 + $136.50
        await expect(cartPage.discount).toHaveText('- $22.60'); // 15% = $22.5975
        await expect(cartPage.cartTotal).toHaveText('$128.05'); // $150.65 − $22.5975
      },
    );

    test(
      'should apply the eco discount after the rental discount when both apply',
      { tag: ['@regression'], annotation: testCase('CHK-24') },
      async ({ seedCart, cartPage }) => {
        await seedCart(BOTH_DISCOUNTS_CART);
        await cartPage.open();

        await expect(cartPage.subtotal).toHaveText('$173.04'); // 3 × $12.18 + $136.50
        await expect(cartPage.discount).toHaveText('- $25.96'); // 15% = $25.956
        await expect(cartPage.ecoDiscount).toHaveText('- $7.35'); // 5% of ($173.04 − $25.956) = $7.3542
        await expect(cartPage.cartTotal).toHaveText('$139.73'); // $173.04 − $25.956 − $7.3542
      },
    );
  });

  test.describe('as a guest', () => {
    test.use({ role: 'guest' });

    test.beforeEach(async ({ seedCart, cartPage }) => {
      await seedCart(CART);
      await openCartAndProceed(cartPage);
    });

    test(
      'should place the order when a guest checks out without an account',
      { tag: ['@smoke'], annotation: testCase('CHK-06') },
      async ({ checkoutPage, invoiceClient, adminToken, productClient }) => {
        await test.step('Continue as a guest', async () => {
          await refillStock(productClient, adminToken);
          await checkoutPage.proceedAsGuest({
            email: buildUser().email,
            firstName: 'Guest',
            lastName: 'Tester',
          });
        });

        await test.step('Enter the billing address and pay cash on delivery', async () => {
          await checkoutPage.enterBillingAddress(VIENNA_ADDRESS);
          await checkoutPage.choosePayment(buildPayment('cash-on-delivery'));
          await checkoutPage.checkPayment();
          await expect(checkoutPage.paymentSuccessMessage).toHaveText('Payment was successful');
        });

        const invoice = await test.step('Place the order', async () => {
          const response = await checkoutPage.placeOrder();
          expect(response.url()).toMatch(/\/invoices\/guest$/);
          expect(response.status()).toBe(201);
          return (await response.json()) as Invoice;
        });

        await test.step('Check the confirmation and the stored order', async () => {
          await expect(checkoutPage.orderConfirmation).toHaveText(
            `Thanks for your order! Your invoice number is ${invoice.invoice_number}.`,
          );
          // A guest cannot read the invoice back; an admin can. A guest order belongs to no user.
          const stored = await invoiceClient.getAndParse(invoice.id, adminToken);
          expect(stored.user_id).toBeNull();
          expect(stored.total).toBe(CART_TOTAL);
        });
      },
    );

    test(
      'should place the order for the customer when they sign in during checkout',
      { tag: ['@smoke'], annotation: testCase('CHK-20') },
      async ({ checkoutPage, invoiceClient, userClient, customerToken, productClient, adminToken }) => {
        const profile = await userClient.meAndParse(customerToken);
        const street = await profileStreet(userClient, customerToken);

        await test.step('Sign in on step 2', async () => {
          await refillStock(productClient, adminToken);
          const response = await checkoutPage.signIn(env.users.customer);
          expect(response.status()).toBe(200);
          await expect(checkoutPage.signedInMessage).toHaveText(
            `Hello ${profile.first_name} ${profile.last_name}, you are already logged in. You can proceed to checkout.`,
          );
          await checkoutPage.proceedAsSignedIn();
        });

        const invoice = await test.step('Enter the address and place the order', async () => {
          // Signed in after the page loaded: step 3 fetches the profile only now. Typing before it lands would be overwritten.
          await expect(checkoutPage.billingAddress.street).toHaveValue(street);
          await checkoutPage.enterBillingAddress(VIENNA_ADDRESS);
          return payAndPlaceOrder(checkoutPage, buildPayment('cash-on-delivery'));
        });

        await test.step('Check that the order belongs to the customer', async () => {
          await expect(checkoutPage.orderConfirmation).toHaveText(
            `Thanks for your order! Your invoice number is ${invoice.invoice_number}.`,
          );
          const stored = await invoiceClient.getAndParse(invoice.id, customerToken);
          expect(stored.user_id).toBe(profile.id);
        });
      },
    );

    test.fixme(
      'should place the order for the customer when they sign in after a guest order',
      { tag: ['@regression'], annotation: [testCase('CHK-51'), knownBug('TS-038')] },
      async ({
        checkoutPage,
        cartPage,
        homePage,
        productPage,
        loginPage,
        invoiceClient,
        userClient,
        customerToken,
        productClient,
        adminToken,
        cleanup,
      }) => {
        const profile = await userClient.meAndParse(customerToken);
        const street = await profileStreet(userClient, customerToken);

        await test.step('Place a guest order', async () => {
          await refillStock(productClient, adminToken);
          await checkoutPage.proceedAsGuest({
            email: buildUser().email,
            firstName: 'Guest',
            lastName: 'Tester',
          });
          await checkoutPage.enterBillingAddress(VIENNA_ADDRESS);
          await payAndPlaceOrder(checkoutPage, buildPayment('cash-on-delivery'));
          await expect(checkoutPage.orderConfirmation).toBeVisible();
        });

        await test.step('Put the product into a new cart in the same tab', async () => {
          await homePage.open();
          await homePage.search(PRODUCT);
          await homePage.products.openProduct(PRODUCT);
          await productPage.addToCart(1);
          await expect(productPage.toast.message('Product added to shopping cart.')).toBeVisible();
          cleanup.cart(await cartPage.cartId());
        });

        await test.step('Sign in as the customer', async () => {
          await productPage.header.signInLink.click();
          await loginPage.login(env.users.customer);
          await expect(loginPage.header.userMenu).toBeVisible();
        });

        const response = await test.step('Check out as the signed-in customer', async () => {
          // Signed in, so step 3 is filled from the profile: today the guest details left in the tab skip it, and the
          // order goes to POST /invoices/guest (TS-038).
          await proceedAsCustomer(cartPage, checkoutPage, street);
          await checkoutPage.enterBillingAddress(VIENNA_ADDRESS);
          await checkoutPage.choosePayment(buildPayment('cash-on-delivery'));
          await checkoutPage.checkPayment();
          await expect(checkoutPage.paymentSuccessMessage).toHaveText('Payment was successful');
          return checkoutPage.placeOrder();
        });

        await test.step('Check that the order belongs to the customer', async () => {
          // The tab still holds the guest details of the first order: the app must not send this order as a guest one.
          expect(response.url()).toMatch(/\/invoices$/);
          expect(response.status()).toBe(201);
          const invoice = (await response.json()) as Invoice;
          const stored = await invoiceClient.getAndParse(invoice.id, customerToken);
          expect(stored.user_id).toBe(profile.id);
        });
      },
    );

    test(
      'should show required messages when the guest form is submitted empty',
      { tag: ['@regression'], annotation: testCase('CHK-07') },
      async ({ checkoutPage }) => {
        await checkoutPage.openGuestForm();
        await checkoutPage.guestSubmitButton.click();

        await expect(checkoutPage.guestErrors).toHaveText([
          'Email is required',
          'First name is required',
          'Last name is required',
        ]);
      },
    );

    test(
      'should show the email format message when the guest email is invalid',
      { tag: ['@regression'], annotation: testCase('CHK-47') },
      async ({ checkoutPage }) => {
        await checkoutPage.submitGuestDetails({
          email: 'not-an-email',
          firstName: 'Guest',
          lastName: 'Tester',
        });

        await expect(checkoutPage.guestErrors).toHaveText(['Email format is invalid']);
      },
    );

    test(
      'should not accept the guest when the first name has 1 character',
      { tag: ['@regression'], annotation: testCase('CHK-48') },
      async ({ checkoutPage }) => {
        await checkoutPage.submitGuestDetails({
          email: buildUser().email,
          firstName: 'A',
          lastName: 'Tester',
        });

        // Anchor: the form was validated. The block has no text (TS-046), so only its presence is checked.
        await expect(checkoutPage.guestFirstNameError).toBeVisible();
        await expect(checkoutPage.guestContinuation).toBeHidden();
      },
    );

    test.fixme(
      'should name the 2-character minimum when the guest first name is too short',
      { tag: ['@regression'], annotation: [testCase('CHK-50'), knownBug('TS-046')] },
      async ({ checkoutPage }) => {
        await checkoutPage.submitGuestDetails({
          email: buildUser().email,
          firstName: 'A',
          lastName: 'Tester',
        });

        await expect(checkoutPage.guestFirstNameError).toHaveText(/\b2\b/);
      },
    );

    test(
      'should accept the guest when the names have 2 characters',
      { tag: ['@regression'], annotation: testCase('CHK-49') },
      async ({ checkoutPage }) => {
        const email = buildUser().email;

        await checkoutPage.submitGuestDetails({ email, firstName: 'Al', lastName: 'Bo' });

        await expect(checkoutPage.guestContinuation).toHaveText(`Continuing as guest: Al Bo (${email})`);
      },
    );
  });
});
