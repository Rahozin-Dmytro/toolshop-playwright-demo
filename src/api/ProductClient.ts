import type { APIRequestContext, APIResponse } from '@playwright/test';
import { parseOk } from './http';
import type { Product, ProductList } from './types';

/** /products. Reads need no auth. Product ids are regenerated on every reseed, so look products up by name. */
export class ProductClient {
  constructor(private readonly request: APIRequestContext) {}

  async search(query: string): Promise<APIResponse> {
    return this.request.get('/products/search', { params: { q: query } });
  }

  /** The single product with exactly this name; throws if there is none or more than one. */
  async findByName(name: string): Promise<Product> {
    const list = await parseOk<ProductList>(await this.search(name), `Search products "${name}"`);
    const matches = list.data.filter((product) => product.name === name);
    if (matches.length !== 1 || !matches[0]) {
      throw new Error(`Expected exactly one product named "${name}", found ${matches.length}.`);
    }
    return matches[0];
  }
}
