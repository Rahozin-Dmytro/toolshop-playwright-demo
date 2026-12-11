import { expect, test, testCase } from '../../../src/fixtures';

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
});
