import type { APIResponse } from '@playwright/test';
import type { Brand, InvoiceRequest, TestUser } from '../api/types';
import { env } from '../config/env';
import { buildBrand } from '../data/brand';
import { buildInvoiceRequest, ORDER_PRODUCT, SEEDED_STOCK } from '../data/order';
import { buildPayment, type Payment } from '../data/payment';
import { VIENNA_ADDRESS } from '../data/registration';
import { buildUser } from '../data/user';
import { test as apiTest } from './api.fixtures';

interface Cleanup {
  /** Pass every POST /brands response made inside the test: if it created a brand (201), the brand is deleted after the test, even if the test fails. */
  brand: (createResponse: APIResponse) => void;
  /** Pass the id of a cart the test created (UI: `cartPage.cartId()`; API: `orderRequest`): it is deleted after the test. */
  cart: (cartId: string) => void;
  /**
   * Pass the email of every account the test may create (UI registration) before submitting it: if an account with
   * that email exists after the test, it is deleted, even if the test fails. Found by email because after a successful
   * registration the app reloads the page and the browser drops the response body with the new id.
   */
  user: (email: string) => void;
}

/** A product, by its exact name, and how many of it to put in the cart. */
export interface CartLine {
  name: string;
  quantity: number;
}

interface Data {
  /** Customer registered via API for this test only and deleted after it, even if the test fails. */
  createdUser: TestUser;
  /** Brand created via API before the test and deleted after it, even if the test fails. */
  createdBrand: Brand;
  cleanup: Cleanup;
  /**
   * Returns a ready POST /invoices body: a fresh cart with 1 × Combination Pliers ($14.15, stock refilled first), billed
   * to the looked-up Vienna address, paid with `payment` (default: cash on delivery). Call it once per order.
   * The carts are deleted after the test (`cleanup.cart`): an order placed through the API leaves its cart in place.
   */
  orderRequest: (payment?: Payment) => Promise<InvoiceRequest>;
  /**
   * Creates a cart via API and hands it to this test's browser tab. Call it once, before the first navigation.
   * The app keeps the cart only in sessionStorage (cart_id, cart_quantity), so they are set before the app starts.
   * The cart is deleted after the test, unless the test placed an order: the app deletes the cart itself then.
   */
  seedCart: (lines: CartLine[]) => Promise<void>;
}

export const test = apiTest.extend<Data>({
  createdUser: async ({ userClient }, use) => {
    const newUser = buildUser();
    const user = await userClient.registerAndParse(newUser);
    await use({ ...user, password: newUser.password });
    // Fresh admin token at teardown time: the test may have run longer than a token lives.
    const response = await userClient.delete(user.id, await userClient.loginAndGetToken(env.users.admin));
    // 409: the user has favorites or orders and cannot be deleted (orders cannot be deleted at all). Kept, but reported.
    if (response.status() === 409) {
      console.warn(`Cleanup: user ${user.id} kept (409): it has favorites or orders.`);
    } else if (response.status() !== 204) {
      const body = (await response.text()).slice(0, 300);
      throw new Error(`Cleanup: user ${user.id} not deleted: ${response.status()} — ${body}`);
    }
  },
  createdBrand: async ({ brandClient, userClient, adminToken }, use) => {
    const brand = await brandClient.createAndParse(buildBrand(), adminToken);
    await use(brand);
    // 404 is fine: the test may have deleted it.
    await brandClient.deleteIfExists(brand.id, await userClient.loginAndGetToken(env.users.admin));
  },
  cleanup: async ({ brandClient, cartClient, userClient }, use) => {
    const brandResponses: APIResponse[] = [];
    const cartIds: string[] = [];
    const userEmails: string[] = [];
    await use({
      brand: (createResponse) => brandResponses.push(createResponse),
      cart: (cartId) => cartIds.push(cartId),
      user: (email) => userEmails.push(email),
    });
    // Every group runs even if an earlier one fails; all failures are reported together at the end.
    const failures: string[] = [];
    const attempt = async (what: string, work: () => Promise<void>): Promise<void> => {
      try {
        await work();
      } catch (error) {
        failures.push(`${what}: ${error instanceof Error ? error.message : String(error)}`);
      }
    };
    for (const email of userEmails) {
      await attempt(`user ${email}`, async () => {
        const token = await userClient.loginAndGetToken(env.users.admin);
        const user = await userClient.findByEmail(email, token);
        if (!user) return;
        const response = await userClient.delete(user.id, token);
        if (response.status() !== 204) throw new Error(`not deleted: ${response.status()}`);
      });
    }
    const created = brandResponses.filter((response) => response.status() === 201);
    if (created.length > 0) {
      await attempt('brands', async () => {
        const ids = await Promise.all(created.map(async (response) => ((await response.json()) as Brand).id));
        const token = await userClient.loginAndGetToken(env.users.admin);
        await Promise.all(ids.map((id) => brandClient.deleteIfExists(id, token)));
      });
    }
    for (const cartId of cartIds) {
      await attempt(`cart ${cartId}`, async () => {
        const response = await cartClient.delete(cartId);
        // 404: the test placed an order through the UI, and the app deleted the cart after it.
        if (response.status() !== 204 && response.status() !== 404) {
          throw new Error(`not deleted: ${response.status()}`);
        }
      });
    }
    if (failures.length > 0) throw new Error(`Cleanup failed — ${failures.join('; ')}`);
  },
  orderRequest: async ({ productClient, cartClient, postcodeClient, adminToken, cleanup }, use) => {
    await use(async (payment = buildPayment('cash-on-delivery')) => {
      // Orders take stock and the app never checks it: without a refill, repeated runs sell the product out.
      const product = await productClient.setStockByNameAndParse(ORDER_PRODUCT, SEEDED_STOCK, adminToken);
      const cart = await cartClient.createAndParse();
      cleanup.cart(cart.id);
      await cartClient.addItemAndParse(cart.id, { product_id: product.id, quantity: 1 });
      const { country, postalCode, houseNumber } = VIENNA_ADDRESS;
      const address = await postcodeClient.lookupAndParse(country, postalCode, houseNumber);
      return buildInvoiceRequest(cart.id, address, payment);
    });
  },
  seedCart: async ({ page, productClient, cartClient }, use) => {
    let cartId: string | undefined;
    await use(async (lines) => {
      if (cartId) throw new Error('seedCart: call it once per test; the tab can hold only one cart.');
      const cart = await cartClient.createAndParse();
      cartId = cart.id;
      for (const { name, quantity } of lines) {
        const product = await productClient.findByName(name);
        await cartClient.addItemAndParse(cart.id, { product_id: product.id, quantity });
      }
      const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
      // The script runs before every navigation. A marker makes it write once per tab, so later UI changes stay,
      // including an emptied cart: the old cart id is never put back after the app removes it.
      await page.addInitScript(
        ({ origin, id, total }) => {
          const marker = 'qa-seeded-cart';
          if (window.location.origin !== origin || window.sessionStorage.getItem(marker)) return;
          window.sessionStorage.setItem(marker, id);
          window.sessionStorage.setItem('cart_id', id);
          window.sessionStorage.setItem('cart_quantity', String(total));
        },
        { origin: new URL(env.baseUrl).origin, id: cart.id, total: quantity },
      );
    });
    if (!cartId) return;
    const response = await cartClient.delete(cartId);
    // 404: the test placed an order, and the app deleted the cart after it.
    if (response.status() !== 204 && response.status() !== 404) {
      throw new Error(`Cleanup: cart ${cartId} not deleted: ${response.status()}`);
    }
  },
});
