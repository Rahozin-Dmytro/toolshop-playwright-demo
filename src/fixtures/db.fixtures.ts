import { test as base } from '@playwright/test';
import { createPool, type Pool } from 'mysql2/promise';
import { env } from '../config/env';
import { DbClient } from '../db/DbClient';

interface Database {
  /** Read-only DB client (account qa_readonly). Returns what the app stored; it cannot change anything. */
  db: DbClient;
}

interface WorkerFixtures {
  /** One connection pool per worker from env.db, closed when the worker ends. */
  dbPool: Pool;
}

export const test = base.extend<Database, WorkerFixtures>({
  dbPool: [
    async ({}, use) => {
      const pool = createPool({ ...env.db, connectionLimit: 2 });
      await use(pool);
      await pool.end();
    },
    { scope: 'worker' },
  ],
  db: async ({ dbPool }, use) => {
    await use(new DbClient(dbPool));
  },
});
