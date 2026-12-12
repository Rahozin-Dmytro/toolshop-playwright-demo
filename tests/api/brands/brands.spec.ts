import type { Brand } from '../../../src/api/types';
import { buildBrand } from '../../../src/data/brand';
import { expect, knownBug, test, testCase } from '../../../src/fixtures';

/** Brands created via API get a lowercase ULID (Crockford base32: no i, l, o, u). */
const LOWERCASE_ULID = /^[0-9a-hjkmnp-tv-z]{26}$/;

// Writes are sent with the admin token: brands are admin data, and the API accepting them without a token is a bug (TS-002).
test.describe('Brands API', { tag: ['@api'] }, () => {
  test(
    'should create brand and return it by id when name and slug are valid',
    { tag: ['@smoke'], annotation: testCase('BRAND-01') },
    async ({ brandClient, adminToken, cleanup }) => {
      const brand = buildBrand();

      const response = await test.step('Create brand', () => brandClient.create(brand, adminToken));

      cleanup.brand(response);

      expect(response.status()).toBe(201);
      const created = (await response.json()) as Brand;
      expect(created).toEqual({ ...brand, id: expect.stringMatching(LOWERCASE_ULID) });

      await test.step('Read brand back by the returned id', async () => {
        expect(await brandClient.getAndParse(created.id)).toEqual(created);
      });
    },
  );

  test(
    'should update brand name and slug when new values are sent',
    { tag: ['@regression'], annotation: testCase('BRAND-02') },
    async ({ brandClient, createdBrand, adminToken }) => {
      const changes = buildBrand();

      const response = await test.step('Update brand', () =>
        brandClient.update(createdBrand.id, changes, adminToken));

      expect(response.status()).toBe(200);
      expect(await response.json()).toEqual({ success: true });

      await test.step('Read brand back', async () => {
        expect(await brandClient.getAndParse(createdBrand.id)).toEqual({ id: createdBrand.id, ...changes });
      });
    },
  );

  test(
    'should delete brand so it is no longer found when the token belongs to an admin',
    { tag: ['@regression'], annotation: testCase('BRAND-03') },
    async ({ brandClient, createdBrand, adminToken }) => {
      const response = await test.step('Delete brand as admin', () =>
        brandClient.delete(createdBrand.id, adminToken));

      expect(response.status()).toBe(204);

      await test.step('Read deleted brand', async () => {
        const readBack = await brandClient.get(createdBrand.id);
        expect(readBack.status()).toBe(404);
        expect(await readBack.json()).toEqual({ message: 'Requested item not found' });
      });
    },
  );

  test(
    'should reject deletion with 401 and keep the brand when no token is sent',
    { tag: ['@regression'], annotation: testCase('BRAND-04') },
    async ({ brandClient, createdBrand }) => {
      const response = await test.step('Delete brand without a token', () =>
        brandClient.delete(createdBrand.id, undefined));

      expect(response.status()).toBe(401);
      expect(await response.json()).toEqual({ message: 'Unauthorized' });

      await test.step('Brand still exists', async () => {
        expect(await brandClient.getAndParse(createdBrand.id)).toEqual(createdBrand);
      });
    },
  );

  test(
    'should reject deletion with 403 and keep the brand when the token belongs to a customer',
    { tag: ['@regression'], annotation: testCase('BRAND-05') },
    async ({ brandClient, createdBrand, customerToken }) => {
      const response = await test.step('Delete brand as customer', () =>
        brandClient.delete(createdBrand.id, customerToken));

      expect(response.status()).toBe(403);
      expect(await response.json()).toEqual({ message: 'Forbidden' });

      await test.step('Brand still exists', async () => {
        expect(await brandClient.getAndParse(createdBrand.id)).toEqual(createdBrand);
      });
    },
  );

  test(
    'should reject creation with 422 when name is missing',
    { tag: ['@regression'], annotation: testCase('BRAND-06') },
    async ({ brandClient, adminToken, cleanup }) => {
      const { slug } = buildBrand();

      const response = await brandClient.create({ slug }, adminToken);
      cleanup.brand(response);

      expect(response.status()).toBe(422);
      expect(await response.json()).toEqual({ name: ['The name field is required.'] });
    },
  );

  test(
    'should reject creation with 409 when the slug already exists',
    { tag: ['@regression'], annotation: testCase('BRAND-07') },
    async ({ brandClient, createdBrand, adminToken, cleanup }) => {
      const response = await brandClient.create(buildBrand({ slug: createdBrand.slug }), adminToken);
      cleanup.brand(response);

      expect(response.status()).toBe(409);
      expect(await response.json()).toEqual({ slug: ['A brand already exists with this slug.'] });
    },
  );

  test.fixme(
    'should reject creation with 401 when no token is sent',
    { tag: ['@regression'], annotation: [testCase('BRAND-08'), knownBug('TS-002')] },
    async ({ brandClient, cleanup }) => {
      const response = await brandClient.create(buildBrand(), undefined);
      // Today the brand is created (201): the cleanup deletes it.
      cleanup.brand(response);

      // Same answer as DELETE /brands without a token (BRAND-04): the auth middleware's 401.
      expect(response.status()).toBe(401);
      expect(await response.json()).toEqual({ message: 'Unauthorized' });
    },
  );
});
