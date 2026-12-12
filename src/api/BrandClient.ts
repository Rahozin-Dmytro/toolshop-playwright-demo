import type { APIRequestContext, APIResponse } from '@playwright/test';
import { authHeader, parseOk } from './http';
import type { Brand, NewBrand } from './types';

/**
 * /brands. GET needs no auth. Writes are admin only, so they take an explicit token: today the API accepts POST and PUT
 * without one (TS-002), but tests send the admin token, so a fix of TS-002 does not break them.
 * GET /brands/{id} is cached server-side by the exact id string: read back with the id POST returned.
 */
export class BrandClient {
  constructor(private readonly request: APIRequestContext) {}

  /** Raw request: the body may be incomplete so negative tests can send invalid data. */
  async create(brand: Partial<NewBrand>, token: string | undefined): Promise<APIResponse> {
    return this.request.post('/brands', { data: brand, headers: authHeader(token) });
  }

  async createAndParse(brand: NewBrand, token: string): Promise<Brand> {
    return parseOk<Brand>(await this.create(brand, token), 'Create brand');
  }

  async get(id: string): Promise<APIResponse> {
    return this.request.get(`/brands/${id}`);
  }

  async getAndParse(id: string): Promise<Brand> {
    return parseOk<Brand>(await this.get(id), `Get brand ${id}`);
  }

  /** PUT is partial: only the fields sent are changed. Returns 200 {"success":true}. */
  async update(id: string, changes: Partial<NewBrand>, token: string | undefined): Promise<APIResponse> {
    return this.request.put(`/brands/${id}`, { data: changes, headers: authHeader(token) });
  }

  async delete(id: string, token: string | undefined): Promise<APIResponse> {
    return this.request.delete(`/brands/${id}`, { headers: authHeader(token) });
  }

  /** Cleanup helper: 204 and 404 (already deleted, e.g. by the test) are fine; any other status throws. */
  async deleteIfExists(id: string, token: string): Promise<void> {
    const response = await this.delete(id, token);
    if (response.status() !== 204 && response.status() !== 404) {
      const body = (await response.text()).slice(0, 300);
      throw new Error(`Cleanup: brand ${id} not deleted: ${response.status()} — ${body}`);
    }
  }
}
