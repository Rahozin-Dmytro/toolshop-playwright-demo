import { mergeTests } from '@playwright/test';
import { test as dataTest } from './data.fixtures';
import { test as dbTest } from './db.fixtures';
import { test as pagesTest } from './pages.fixtures';

/**
 * The only `test` specs import. Each group lives in its own file; data fixtures extend the API ones, so the merged test
 * gets clients, tokens, the `role` session, test data, page objects and the DB client.
 */
export const test = mergeTests(dataTest, pagesTest, dbTest);

export { expect } from '@playwright/test';
export { knownBug, testCase } from './annotations';
export type { CartLine } from './data.fixtures';
