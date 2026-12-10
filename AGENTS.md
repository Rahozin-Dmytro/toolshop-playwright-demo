# Rules for AI agents

## Secrets & data

- Credentials come only from the env config (`src/config/env.ts`). Required vars are listed in `.env.example`
- Never read `.env*` (except `.env.example`), `.auth/`, `storageState*.json`, captured `*.har` files
- Never hardcode credentials, tokens or real user data in code, logs, screenshots or test output
- Never run commands that print environment variables
- Test data: synthetic only (`@example.com` emails, generated values), never copied from real users or production
