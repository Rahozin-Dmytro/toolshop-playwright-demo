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

  /** Admin only. Returns 409 while the user still has favorites or orders. */
  async delete(id: string, token: string | undefined): Promise<APIResponse> {
    return this.request.delete(`/users/${id}`, { headers: authHeader(token) });
  }
}
