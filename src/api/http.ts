import type { APIResponse } from '@playwright/test';

/** Returns the parsed JSON body; throws with status and a trimmed body if the response is not 2xx. */
export async function parseOk<T>(response: APIResponse, action: string): Promise<T> {
  if (!response.ok()) {
    const body = (await response.text()).slice(0, 300);
    throw new Error(`${action} failed: ${response.status()} ${response.statusText()} — ${body}`);
  }
  return (await response.json()) as T;
}

/** Authorization header for a JWT; no header when the token is undefined (anonymous request). */
export function authHeader(token: string | undefined): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}
