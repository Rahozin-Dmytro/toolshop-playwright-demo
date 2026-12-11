import { expect, knownBug, test, testCase } from '../../../src/fixtures';

/** Non-rental products of the seed; no test adds or deletes products. */
const SEEDED_PRODUCTS = 50;

const CO2_SORTS = [
  { direction: 'asc', label: 'A to E', first: 'B', order: (a: string, b: string) => a.localeCompare(b) },
  { direction: 'desc', label: 'E to A', first: 'E', order: (a: string, b: string) => b.localeCompare(a) },
];

/** The API documents sorting by name and price; the UI adds co2_rating. Anything else should be refused. */
const UNSUPPORTED_SORTS = [
  { sort: 'stock,asc', column: 'the hidden stock column', bug: 'TS-061' },
  { sort: 'foo,asc', column: 'an unknown column', bug: 'TS-006' },
];

test.describe('Products API', { tag: ['@api'] }, () => {
  test(
    'should include the products priced exactly at the limits when the list is filtered by price',
    { tag: ['@regression'], annotation: testCase('CAT-23') },
    async ({ productClient }) => {
      const list = await test.step('List products priced between 12.01 and 14.15', () =>
        productClient.listAndParse({ between: 'price,12.01,14.15' }));

      expect(list.total).toBe(9);
      const priceByName = Object.fromEntries(list.data.map((product) => [product.name, product.price]));
      expect(priceByName['Pliers']).toBe(12.01);
      expect(priceByName['Combination Pliers']).toBe(14.15);
    },
  );

  test(
    'should return the products of the subcategories when the list is filtered by a parent slug',
    { tag: ['@regression'], annotation: testCase('CAT-38') },
    async ({ productClient }) => {
      const list = await test.step('List products of the power-tools category', () =>
        productClient.listAndParse({ by_category_slug: 'power-tools' }));

      expect(list.total).toBe(8);
      expect(list.data).toHaveLength(8);
      expect(list.data.map((product) => product.category.name).sort()).toEqual([
        'Drill',
        'Drill',
        'Drill',
        'Drill',
        'Sander',
        'Sander',
        'Sander',
        'Saw',
      ]);
    },
  );

  for (const { direction, label, first, order } of CO2_SORTS) {
    test(
      `should order the products by CO₂ rating ${label} when the list is sorted by CO₂ rating`,
      { tag: ['@regression'], annotation: testCase('CAT-17') },
      async ({ productClient }) => {
        const products = await test.step(`List all pages sorted by co2_rating,${direction}`, () =>
          productClient.listAllPagesAndParse({ sort: `co2_rating,${direction}` }));

        const ratings = products.map((product) => product.co2_rating);
        expect(products).toHaveLength(SEEDED_PRODUCTS);
        expect(ratings[0]).toBe(first);
        expect(ratings).toEqual([...ratings].sort(order));
      },
    );
  }

  test.fixme(
    'should list every product exactly once across the pages when the list is sorted by CO₂ rating',
    { tag: ['@regression'], annotation: [testCase('CAT-44'), knownBug('TS-067')] },
    async ({ productClient }) => {
      const products = await test.step('List all pages sorted by co2_rating,desc', () =>
        productClient.listAllPagesAndParse({ sort: 'co2_rating,desc' }));

      expect(products).toHaveLength(SEEDED_PRODUCTS);
      expect(new Set(products.map((product) => product.name)).size).toBe(SEEDED_PRODUCTS);
    },
  );

  test(
    'should return an empty page with the same total when a page after the last one is requested',
    { tag: ['@regression'], annotation: testCase('CAT-40') },
    async ({ productClient }) => {
      const firstPage = await productClient.listAndParse({ page: 1 });
      expect(firstPage.data).toHaveLength(9);

      const beyond = await test.step('Request the page after the last one', () =>
        productClient.listAndParse({ page: firstPage.last_page + 1 }));

      expect(beyond.data).toEqual([]);
      expect(beyond.total).toBe(firstPage.total);
    },
  );

  test.fixme(
    'should match the underscore literally when the search text contains one',
    { tag: ['@regression'], annotation: [testCase('CAT-41'), knownBug('TS-059')] },
    async ({ productClient }) => {
      const plain = await productClient.listAndParse({ q: 'pliers' });
      expect(plain.total).toBe(4);

      const wildcard = await test.step('List products matching pl_ers', () =>
        productClient.listAndParse({ q: 'pl_ers' }));

      expect(wildcard.total).toBe(0);
    },
  );

  for (const { sort, column, bug } of UNSUPPORTED_SORTS) {
    test.fixme(
      `should refuse the list when it is sorted by ${column}`,
      { tag: ['@regression'], annotation: [testCase('CAT-42'), knownBug(bug)] },
      async ({ productClient }) => {
        const response = await test.step(`List products sorted by ${sort}`, () =>
          productClient.list({ sort }));

        expect(response.status()).toBe(422);
        expect(await response.json()).toHaveProperty('sort');
      },
    );
  }

  test.fixme(
    'should return the storage solutions when the list is filtered by the kebab-case slug',
    { tag: ['@regression'], annotation: [testCase('CAT-43'), knownBug('TS-063')] },
    async ({ productClient }) => {
      const list = await test.step('List products of the storage-solutions category', () =>
        productClient.listAndParse({ by_category_slug: 'storage-solutions' }));

      expect(list.data.map((product) => product.name).sort()).toEqual([
        'Drawer Tool Cabinet',
        'Tool Cabinet',
      ]);
    },
  );
});
