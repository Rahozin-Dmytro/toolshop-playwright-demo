import type { APIRequestContext, APIResponse } from '@playwright/test';
import { parseOk } from './http';
import type { Category } from './types';

/** /categories. Reads need no auth. Ids change on every reseed: look categories up by name or slug. */
export class CategoryClient {
  constructor(private readonly request: APIRequestContext) {}

  /** Flat list of every category (roots and subcategories), no pagination. */
  async list(): Promise<APIResponse> {
    return this.request.get('/categories');
  }

  async listAndParse(): Promise<Category[]> {
    return parseOk<Category[]>(await this.list(), 'List categories');
  }
}
