import type { APIRequestContext, APIResponse } from '@playwright/test';
import { authHeader, parseOk } from './http';
import type { Credentials, NewUser, TokenResponse, User } from './types';

export class UserClient {
  constructor(private readonly request: APIRequestContext) {}

  async login(credentials: Credentials): Promise<APIResponse> {
    return this.request.post('/users/login', { data: credentials });
  }

  /** Fresh token on every call: tokens live 300 s and refresh/logout invalidate them, so never share one. */
  async loginAndGetToken(credentials: Credentials): Promise<string> {
    return (await parseOk<TokenResponse>(await this.login(credentials), 'Login')).access_token;
  }

  async register(user: NewUser): Promise<APIResponse> {
    return this.request.post('/users/register', { data: user });
  }

  async registerAndParse(user: NewUser): Promise<User> {
    return parseOk<User>(await this.register(user), 'Register user');
  }

  async me(token: string | undefined): Promise<APIResponse> {
    return this.request.get('/users/me', { headers: authHeader(token) });
  }

  async meAndParse(token: string | undefined): Promise<User> {
    return parseOk<User>(await this.me(token), 'Get profile');
  }

  /** Admin only. Customers only (no admins); 15 per page. An email query is matched with LIKE. */
  async search(query: string, token: string | undefined): Promise<APIResponse> {
    return this.request.get('/users/search', { params: { q: query }, headers: authHeader(token) });
  }

  /**
   * Admin only. The customer whose stored email is exactly this string, or undefined. The search itself ignores case,
   * the match does not: the app stores emails as typed, so a test can tell its own account from a case variant.
   */
  async findByEmail(email: string, token: string): Promise<User | undefined> {
    const page = await parseOk<{ data: User[] }>(await this.search(email, token), `Search users "${email}"`);
    return page.data.find((user) => user.email === email);
  }

  /** Admin only. Returns 409 while the user still has favorites or orders. */
  async delete(id: string, token: string | undefined): Promise<APIResponse> {
    return this.request.delete(`/users/${id}`, { headers: authHeader(token) });
  }
}
