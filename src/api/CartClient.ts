import type { APIRequestContext, APIResponse } from '@playwright/test';
import { parseOk } from './http';
import type { Cart, CartItem } from './types';

/** /carts. No auth on any endpoint; a cart is not tied to a user. */
export class CartClient {
  constructor(private readonly request: APIRequestContext) {}

  async create(): Promise<APIResponse> {
    return this.request.post('/carts');
  }

  async createAndParse(): Promise<Cart> {
    return parseOk<Cart>(await this.create(), 'Create cart');
  }

  async addItem(cartId: string, item: CartItem): Promise<APIResponse> {
    return this.request.post(`/carts/${cartId}`, { data: item });
  }

  /** Throws unless the API answers 200 {"result":"item added or updated"}. */
  async addItemAndParse(cartId: string, item: CartItem): Promise<void> {
    await parseOk<{ result: string }>(await this.addItem(cartId, item), `Add item to cart ${cartId}`);
  }

  /** Deletes the cart with all its items: 204, or 404 if it does not exist. */
  async delete(cartId: string): Promise<APIResponse> {
    return this.request.delete(`/carts/${cartId}`);
  }
}
