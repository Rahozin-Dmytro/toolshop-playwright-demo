import type { APIRequestContext, APIResponse } from '@playwright/test';
import { parseOk } from './http';
import type { PostcodeLookup } from './types';

/** GET /postcode-lookup, the address lookup the registration and checkout forms call. No auth. */
export class PostcodeClient {
  constructor(private readonly request: APIRequestContext) {}

  async lookup(country: string, postcode: string, houseNumber: string): Promise<APIResponse> {
    return this.request.get('/postcode-lookup', {
      params: { country, postcode, house_number: houseNumber },
    });
  }

  async lookupAndParse(country: string, postcode: string, houseNumber: string): Promise<PostcodeLookup> {
    return parseOk<PostcodeLookup>(
      await this.lookup(country, postcode, houseNumber),
      `Postcode lookup ${country} ${postcode} ${houseNumber}`,
    );
  }
}
