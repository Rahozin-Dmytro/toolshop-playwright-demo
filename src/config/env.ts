import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env variable ${name}. Copy .env.example to .env and fill it in.`);
  return value;
}

export const env = {
  ci: Boolean(process.env.CI),
  baseUrl: required('BASE_URL'),
  apiUrl: required('API_URL'),
  users: {
    customer: { email: required('CUSTOMER_EMAIL'), password: required('CUSTOMER_PASSWORD') },
    admin: { email: required('ADMIN_EMAIL'), password: required('ADMIN_PASSWORD') },
  },
  /** Read lazily: only DB checks need it, so a `.env` without DB_* still runs every other test. */
  get db() {
    return {
      host: required('DB_HOST'),
      port: Number(required('DB_PORT')),
      database: required('DB_NAME'),
      user: required('DB_USER'),
      password: required('DB_PASSWORD'),
    };
  },
} as const;
