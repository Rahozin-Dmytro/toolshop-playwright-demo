import type { NewBrand } from '../api/types';
import { uniqueId } from './unique';

/** Valid brand with a unique name and slug (Toolshop rejects a duplicate slug); override only what the test is about. */
export function buildBrand(overrides: Partial<NewBrand> = {}): NewBrand {
  const id = uniqueId();
  return {
    name: `QA Brand ${id}`,
    slug: `qa-brand-${id}`,
    ...overrides,
  };
}
