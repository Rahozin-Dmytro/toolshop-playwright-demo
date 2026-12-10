import { randomUUID } from 'node:crypto';

/** Short id that is unique across parallel workers and repeated runs. */
export function uniqueId(): string {
  return randomUUID().replaceAll('-', '').slice(0, 12);
}
