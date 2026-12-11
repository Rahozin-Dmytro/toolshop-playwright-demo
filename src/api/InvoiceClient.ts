import type { APIRequestContext, APIResponse } from '@playwright/test';
import { authHeader, parseOk } from './http';
import type { Invoice } from './types';

/**
 * /invoices. Every read needs a token: a customer sees only their own invoices, an admin sees all (guest orders included).
 * There is no endpoint that deletes an invoice.
 */
export class InvoiceClient {
  constructor(private readonly request: APIRequestContext) {}

  async get(id: string, token: string | undefined): Promise<APIResponse> {
    return this.request.get(`/invoices/${id}`, { headers: authHeader(token) });
  }

  async getAndParse(id: string, token: string): Promise<Invoice> {
    return parseOk<Invoice>(await this.get(id, token), `Get invoice ${id}`);
  }
}
