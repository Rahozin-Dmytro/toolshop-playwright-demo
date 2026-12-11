import type { APIRequestContext, APIResponse } from '@playwright/test';
import { authHeader, parseOk } from './http';
import type { Invoice, InvoiceList, InvoiceRequest, InvoiceStatus, PdfStatus } from './types';

/**
 * /invoices. Every call needs a token: a customer sees only their own invoices, an admin sees all (guest orders included).
 * There is no endpoint that deletes an invoice.
 */
export class InvoiceClient {
  constructor(private readonly request: APIRequestContext) {}

  /** Places an order for the token's user: 201 with the invoice. */
  async create(body: InvoiceRequest, token: string | undefined): Promise<APIResponse> {
    return this.request.post('/invoices', { data: body, headers: authHeader(token) });
  }

  async createAndParse(body: InvoiceRequest, token: string): Promise<Invoice> {
    return parseOk<Invoice>(await this.create(body, token), 'Place order');
  }

  async get(id: string, token: string | undefined): Promise<APIResponse> {
    return this.request.get(`/invoices/${id}`, { headers: authHeader(token) });
  }

  async getAndParse(id: string, token: string): Promise<Invoice> {
    return parseOk<Invoice>(await this.get(id, token), `Get invoice ${id}`);
  }

  async list(token: string | undefined): Promise<APIResponse> {
    return this.request.get('/invoices', { headers: authHeader(token) });
  }

  async listAndParse(token: string): Promise<InvoiceList> {
    return parseOk<InvoiceList>(await this.list(token), 'List invoices');
  }

  /** PUT /invoices/{id}: the owner replaces the order with a body validated like POST. 200 {"success":true}. */
  async update(id: string, body: InvoiceRequest, token: string | undefined): Promise<APIResponse> {
    return this.request.put(`/invoices/${id}`, { data: body, headers: authHeader(token) });
  }

  /** PUT /invoices/{id}/status. Same status again → 404 "Invoice not found". */
  async updateStatus(
    id: string,
    body: { status: InvoiceStatus; status_message?: string },
    token: string | undefined,
  ): Promise<APIResponse> {
    return this.request.put(`/invoices/${id}/status`, { data: body, headers: authHeader(token) });
  }

  /**
   * GET /invoices/{number}/download-pdf-status, keyed by the invoice number, not the id. 400 {"status":"NOT_INITIATED"}
   * until the PDF job is queued, then 200 with INITIATED, IN_PROGRESS and finally COMPLETED (the cron container runs
   * the job once a minute). A 200 alone does not mean the file exists.
   */
  async pdfStatus(invoiceNumber: string, token: string | undefined): Promise<APIResponse> {
    return this.request.get(`/invoices/${invoiceNumber}/download-pdf-status`, { headers: authHeader(token) });
  }

  /** The PDF status as text, from the 200 and the 400 answer alike. */
  async pdfStatusAndParse(invoiceNumber: string, token: string): Promise<PdfStatus> {
    const response = await this.pdfStatus(invoiceNumber, token);
    if (response.status() !== 200 && response.status() !== 400) {
      throw new Error(
        `PDF status of ${invoiceNumber} failed: ${response.status()} ${(await response.text()).slice(0, 300)}`,
      );
    }
    return ((await response.json()) as { status: PdfStatus }).status;
  }

  /** GET /invoices/{number}/download-pdf: the PDF file, or 404 while it is not made yet. */
  async downloadPdf(invoiceNumber: string, token: string | undefined): Promise<APIResponse> {
    return this.request.get(`/invoices/${invoiceNumber}/download-pdf`, { headers: authHeader(token) });
  }
}
