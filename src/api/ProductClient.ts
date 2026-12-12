import type { APIRequestContext, APIResponse } from '@playwright/test';
import { authHeader, parseOk } from './http';
import type { Product, ProductList, ProductListQuery } from './types';

/** /products. Reads need no auth. Product ids are regenerated on every reseed, so look products up by name. */
export class ProductClient {
  constructor(private readonly request: APIRequestContext) {}

  async list(query: ProductListQuery): Promise<APIResponse> {
    return this.request.get('/products', { params: { ...query } });
  }

  async listAndParse(query: ProductListQuery): Promise<ProductList> {
    return parseOk<ProductList>(await this.list(query), 'List products');
  }

  /** Every product of a list, page by page in the order the API returns them. */
  async listAllPagesAndParse(query: ProductListQuery): Promise<Product[]> {
    const first = await this.listAndParse({ ...query, page: 1 });
    const rest = await Promise.all(
      Array.from({ length: first.last_page - 1 }, (_, index) =>
        this.listAndParse({ ...query, page: index + 2 }),
      ),
    );
    return [first, ...rest].flatMap((page) => page.data);
  }

  async search(query: string): Promise<APIResponse> {
    return this.request.get('/products/search', { params: { q: query } });
  }

  /**
   * Sets the stock the way the admin product form does (PUT is partial). Orders take products from stock without any
   * check, so tests that place orders refill what they use.
   */
  async setStock(id: string, stock: number, token: string | undefined): Promise<APIResponse> {
    return this.request.put(`/products/${id}`, { data: { stock }, headers: authHeader(token) });
  }

  async setStockAndParse(id: string, stock: number, token: string): Promise<void> {
    await parseOk<{ success: boolean }>(await this.setStock(id, stock, token), `Set stock of product ${id}`);
  }

  /** Looks the product up by its exact name, sets its stock and returns it (ids change on every reseed). */
  async setStockByNameAndParse(name: string, stock: number, token: string): Promise<Product> {
    const product = await this.findByName(name);
    await this.setStockAndParse(product.id, stock, token);
    return product;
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
