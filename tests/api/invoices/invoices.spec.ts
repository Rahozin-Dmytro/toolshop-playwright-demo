import type { APIResponse } from '@playwright/test';
import type { Invoice } from '../../../src/api/types';
import { ORDER_TOTAL } from '../../../src/data/order';
import { buildPayment } from '../../../src/data/payment';
import { expect, knownBug, test, testCase } from '../../../src/fixtures';

const digits = (value: string): string => value.replace(/\D/g, '');

/** POST /invoices answers 422 in the flat FormRequest shape: `{"payment_details.cvv": ["..."]}`. */
const CARD_FIELD_ERRORS = [
  'payment_details.card_holder_name',
  'payment_details.credit_card_number',
  'payment_details.cvv',
  'payment_details.expiration_date',
];
const errorKeys = async (response: APIResponse): Promise<string[]> =>
  Object.keys((await response.json()) as Record<string, string[]>).sort();

test.describe('Invoices API', { tag: ['@api', '@regression'] }, () => {
  test(
    'should charge the cart price when the order sends its own total',
    { annotation: testCase('PAY-01') },
    async ({ invoiceClient, orderRequest, customerToken }) => {
      const body = { ...(await orderRequest()), total: 0.01, subtotal: 0.01 };

      const response = await test.step('Place the order with its own total', () =>
        invoiceClient.create(body, customerToken));

      expect(response.status()).toBe(201);
      const invoice = (await response.json()) as Invoice;
      expect({ subtotal: invoice.subtotal, total: invoice.total }).toEqual({
        subtotal: ORDER_TOTAL,
        total: ORDER_TOTAL,
      });
    },
  );

  test(
    'should give the order to the caller when the order names another user',
    { annotation: testCase('PAY-02') },
    async ({ invoiceClient, orderRequest, customerToken, userClient, createdUser }) => {
      const body = { ...(await orderRequest()), user_id: createdUser.id };

      const invoice = await test.step('Place the order for another user', () =>
        invoiceClient.createAndParse(body, customerToken));

      const customer = await userClient.meAndParse(customerToken);
      expect(invoice.user_id).toBe(customer.id);
    },
  );

  test(
    'should hide the order when another customer opens it',
    { annotation: testCase('PAY-03') },
    async ({ invoiceClient, orderRequest, customerToken, userClient, createdUser }) => {
      const invoice = await invoiceClient.createAndParse(await orderRequest(), customerToken);

      await test.step('The owner can open it', async () => {
        expect((await invoiceClient.getAndParse(invoice.id, customerToken)).id).toBe(invoice.id);
      });

      const response = await test.step('Another customer opens it', async () =>
        invoiceClient.get(invoice.id, await userClient.loginAndGetToken(createdUser)));

      expect(response.status()).toBe(404);
      expect(await response.json()).toEqual({ message: 'Requested item not found' });
    },
  );

  test(
    'should refuse the order when no one is signed in',
    { annotation: testCase('PAY-04') },
    async ({ invoiceClient, orderRequest }) => {
      const response = await invoiceClient.create(await orderRequest(), undefined);

      expect(response.status()).toBe(401);
      expect(await response.json()).toEqual({ message: 'Unauthorized' });
    },
  );

  test.fixme(
    'should mask the card number and leave out the CVV when the order is read',
    { annotation: [testCase('PAY-05'), knownBug('TS-029')] },
    async ({ invoiceClient, orderRequest, customerToken }) => {
      const body = await orderRequest(buildPayment('credit-card'));
      const placed = await invoiceClient.createAndParse(body, customerToken);

      const invoice = await test.step('Read the order', () =>
        invoiceClient.getAndParse(placed.id, customerToken));

      expect(invoice.payment?.payment_method).toBe('credit-card');
      const details = invoice.payment?.payment_details ?? {};
      expect.soft(digits(details.credit_card_number ?? '').length).toBeLessThanOrEqual(4);
      expect.soft(details.cvv ?? '').toBe('');
    },
  );

  test.fixme(
    'should refuse the order when the card details are invalid',
    { annotation: [testCase('PAY-06'), knownBug('TS-030')] },
    async ({ invoiceClient, orderRequest, customerToken }) => {
      const body = await orderRequest(
        buildPayment('credit-card', {
          cardNumber: 'x',
          expirationDate: '01/2001',
          cvv: '1',
          cardHolderName: '1',
        }),
      );

      const response = await invoiceClient.create(body, customerToken);

      expect(response.status()).toBe(422);
      expect(await errorKeys(response)).toEqual(CARD_FIELD_ERRORS);
    },
  );

  test.fixme(
    'should refuse the order and store nothing when the card details are empty',
    { annotation: [testCase('PAY-07'), knownBug('TS-031')] },
    async ({ invoiceClient, orderRequest, userClient, createdUser }) => {
      const token = await userClient.loginAndGetToken(createdUser);
      const body = { ...(await orderRequest(buildPayment('credit-card'))), payment_details: {} };

      const response = await test.step('Place the order without card details', () =>
        invoiceClient.create(body, token));

      expect(response.status()).toBe(422);
      expect(await errorKeys(response)).toEqual(CARD_FIELD_ERRORS);

      await test.step('The customer still has no invoice', async () => {
        expect((await invoiceClient.listAndParse(token)).total).toBe(0);
      });
    },
  );

  test.fixme(
    'should keep the order total when the owner sends a new one',
    { annotation: [testCase('PAY-08'), knownBug('TS-032')] },
    async ({ invoiceClient, orderRequest, customerToken }) => {
      const body = await orderRequest();
      const invoice = await invoiceClient.createAndParse(body, customerToken);

      await test.step('The owner sends the order again unchanged', async () => {
        // Anchor: the same body is a valid update, so a 422 below can only come from the new total.
        expect((await invoiceClient.update(invoice.id, body, customerToken)).status()).toBe(200);
      });

      await test.step('The owner sends the order again with a new total', async () => {
        const response = await invoiceClient.update(
          invoice.id,
          { ...body, total: 0.01, subtotal: 0.01 },
          customerToken,
        );
        // Either outcome keeps the price: the new total ignored (200) or refused (422).
        expect([200, 422], `status of the update: ${response.status()}`).toContain(response.status());
      });

      const readBack = await invoiceClient.getAndParse(invoice.id, customerToken);
      expect({ subtotal: readBack.subtotal, total: readBack.total }).toEqual({
        subtotal: ORDER_TOTAL,
        total: ORDER_TOTAL,
      });
    },
  );

  test.fixme(
    "should keep the status when a customer changes another customer's order",
    { annotation: [testCase('PAY-09'), knownBug('TS-033')] },
    async ({ invoiceClient, orderRequest, customerToken, userClient, createdUser }) => {
      const invoice = await invoiceClient.createAndParse(await orderRequest(), customerToken);

      const response = await test.step('Another customer completes the order', async () =>
        invoiceClient.updateStatus(
          invoice.id,
          { status: 'COMPLETED', status_message: 'Completed by a stranger' },
          await userClient.loginAndGetToken(createdUser),
        ));

      expect(response.status()).toBe(403);
      expect((await invoiceClient.getAndParse(invoice.id, customerToken)).status).toBe(
        'AWAITING_FULFILLMENT',
      );
    },
  );

  test(
    'should ship the order when the admin sets its status',
    { annotation: testCase('PAY-10') },
    async ({ invoiceClient, orderRequest, customerToken, adminToken }) => {
      const invoice = await invoiceClient.createAndParse(await orderRequest(), customerToken);

      const response = await test.step('The admin ships the order', () =>
        invoiceClient.updateStatus(
          invoice.id,
          { status: 'SHIPPED', status_message: 'Shipped by QA' },
          adminToken,
        ));

      expect(response.status()).toBe(200);
      expect(await response.json()).toEqual({ success: true });
      expect((await invoiceClient.getAndParse(invoice.id, customerToken)).status).toBe('SHIPPED');
    },
  );

  test.fixme(
    'should refuse the invoice PDF when another customer downloads it',
    { annotation: [testCase('PAY-11'), knownBug('TS-034')] },
    async ({ invoiceClient, orderRequest, customerToken, userClient, createdUser }) => {
      // The cron container makes invoice PDFs once a minute: the wait for the file is part of the scenario.
      test.setTimeout(120_000);
      const invoice = await invoiceClient.createAndParse(await orderRequest(), customerToken);

      await test.step('Wait until the PDF of the order is made', async () => {
        await expect
          .poll(() => invoiceClient.pdfStatusAndParse(invoice.invoice_number, customerToken), {
            timeout: 90_000,
            intervals: [5_000],
          })
          .toBe('COMPLETED');
      });

      await test.step('The owner downloads it', async () => {
        const own = await invoiceClient.downloadPdf(invoice.invoice_number, customerToken);
        expect(own.status()).toBe(200);
        expect(own.headers()['content-type']).toBe('application/pdf');
      });

      const response = await test.step('Another customer downloads it', async () =>
        invoiceClient.downloadPdf(invoice.invoice_number, await userClient.loginAndGetToken(createdUser)));

      expect([403, 404], `status of the download by another customer: ${response.status()}`).toContain(
        response.status(),
      );
      expect((await response.body()).subarray(0, 4).toString()).not.toBe('%PDF');
    },
  );

  test.fixme(
    'should give every order its own number when orders are placed at the same time',
    { annotation: [testCase('PAY-12'), knownBug('TS-035')] },
    async ({ invoiceClient, orderRequest, customerToken }) => {
      const bodies = await Promise.all(Array.from({ length: 8 }, () => orderRequest()));

      const invoices = await test.step('Place 8 orders at the same time', () =>
        Promise.all(bodies.map((body) => invoiceClient.createAndParse(body, customerToken))));

      const numbers = invoices.map((invoice) => invoice.invoice_number);
      expect(new Set(numbers).size, `invoice numbers: ${numbers.join(', ')}`).toBe(numbers.length);
    },
  );
});
