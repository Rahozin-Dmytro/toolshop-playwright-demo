import { test as base, type APIRequestContext } from '@playwright/test';
import { BrandClient } from '../api/BrandClient';
import { CartClient } from '../api/CartClient';
import { CategoryClient } from '../api/CategoryClient';
import { InvoiceClient } from '../api/InvoiceClient';
import { PaymentClient } from '../api/PaymentClient';
import { PostcodeClient } from '../api/PostcodeClient';
import { ProductClient } from '../api/ProductClient';
import { UserClient } from '../api/UserClient';
import { env } from '../config/env';

export type Role = 'guest' | 'customer' | 'admin';

interface Options {
  /** Who the browser is signed in as. Default: customer. Switch per file or describe: test.use({ role: 'guest' }). */
  role: Role;
}

interface Api {
  /** API_URL context with JSON headers. The built-in `request` uses the project's baseURL (the UI in e2e), so clients use this. */
  apiContext: APIRequestContext;
  userClient: UserClient;
  brandClient: BrandClient;
  productClient: ProductClient;
  categoryClient: CategoryClient;
  cartClient: CartClient;
  invoiceClient: InvoiceClient;
  paymentClient: PaymentClient;
  postcodeClient: PostcodeClient;
  /** Fresh admin token for this test. */
  adminToken: string;
  /** Fresh token of the seeded customer for this test. Never use it for logout or refresh: that would invalidate it. */
  customerToken: string;
}

export const test = base.extend<Options & Api>({
  role: ['customer', { option: true }],

  // Signs the browser in by putting a fresh API token where the app keeps it (localStorage 'auth-token').
  // One token per test: Toolshop tokens expire after 300 s, and a refresh or logout invalidates the token for everyone using it.
  storageState: async ({ role, userClient }, use) => {
    if (role === 'guest') {
      await use({ cookies: [], origins: [] });
      return;
    }
    const token = await userClient.loginAndGetToken(env.users[role]);
    await use({
      cookies: [],
      origins: [
        { origin: new URL(env.baseUrl).origin, localStorage: [{ name: 'auth-token', value: token }] },
      ],
    });
  },

  apiContext: async ({ playwright }, use) => {
    const context = await playwright.request.newContext({
      baseURL: env.apiUrl,
      // Without Accept: application/json some validation errors come back as a 302 redirect to an HTML page.
      extraHTTPHeaders: { Accept: 'application/json' },
    });
    await use(context);
    await context.dispose();
  },
  userClient: async ({ apiContext }, use) => {
    await use(new UserClient(apiContext));
  },
  brandClient: async ({ apiContext }, use) => {
    await use(new BrandClient(apiContext));
  },
  productClient: async ({ apiContext }, use) => {
    await use(new ProductClient(apiContext));
  },
  categoryClient: async ({ apiContext }, use) => {
    await use(new CategoryClient(apiContext));
  },
  cartClient: async ({ apiContext }, use) => {
    await use(new CartClient(apiContext));
  },
  invoiceClient: async ({ apiContext }, use) => {
    await use(new InvoiceClient(apiContext));
  },
  paymentClient: async ({ apiContext }, use) => {
    await use(new PaymentClient(apiContext));
  },
  postcodeClient: async ({ apiContext }, use) => {
    await use(new PostcodeClient(apiContext));
  },
  adminToken: async ({ userClient }, use) => {
    await use(await userClient.loginAndGetToken(env.users.admin));
  },
  customerToken: async ({ userClient }, use) => {
    await use(await userClient.loginAndGetToken(env.users.customer));
  },
});
