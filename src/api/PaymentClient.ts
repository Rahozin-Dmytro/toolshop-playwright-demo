import type { APIRequestContext, APIResponse } from '@playwright/test';
import type { PaymentCheckRequest } from './types';

/**
 * POST /payment/check, the check the payment step runs before the order is placed. No auth.
 * 200 {"message":"Payment was successful"}; invalid details → 422 {message, errors}.
 */
export class PaymentClient {
  constructor(private readonly request: APIRequestContext) {}

  async check(body: PaymentCheckRequest): Promise<APIResponse> {
    return this.request.post('/payment/check', { data: body });
  }
}
