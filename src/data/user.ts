import type { NewUser } from '../api/types';
import { uniqueId } from './unique';

/**
 * Valid customer with a unique @example.com email and a random strong password
 * (Toolshop rejects weak passwords and passwords found in public breach lists).
 */
export function buildUser(overrides: Partial<NewUser> = {}): NewUser {
  const id = uniqueId();
  return {
    first_name: 'Auto',
    last_name: 'Tester',
    email: `qa.${id}@example.com`,
    password: `Qa-${id}#9xZ`,
    ...overrides,
  };
}
