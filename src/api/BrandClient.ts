import type { APIRequestContext, APIResponse } from '@playwright/test';
import { authHeader, parseOk } from './http';
import type { Brand, NewBrand } from './types';

/**
 * /brands. GET, POST and PUT need no auth; DELETE is admin only, so it takes an explicit token.
 * GET /brands/{id} is cached server-side by the exact id string: read back with the id POST returned.
 */
export class BrandClient {
  constructor(private readonly request: APIRequestContext) {}

  /** Raw request: the body may be incomplete so negative tests can send invalid data. */
  async create(brand: Partial<NewBrand>): Promise<APIResponse> {
    return this.request.post('/brands', { data: brand });
  }

  async createAndParse(brand: NewBrand): Promise<Brand> {
    return parseOk<Brand>(await this.create(brand), 'Create brand');
  }

  async get(id: string): Promise<APIResponse> {
    return this.request.get(`/brands/${id}`);
  }

  async getAndParse(id: string): Promise<Brand> {
    return parseOk<Brand>(await this.get(id), `Get brand ${id}`);
  }

  /** PUT is partial: only the fields sent are changed. Returns 200 {"success":true}. */
  async update(id: string, changes: Partial<NewBrand>): Promise<APIResponse> {
    return this.request.put(`/brands/${id}`, { data: changes });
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
