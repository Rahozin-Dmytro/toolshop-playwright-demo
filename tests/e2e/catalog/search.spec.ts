import type { ProductList } from '../../../src/api/types';
import { expect, knownBug, test, testCase } from '../../../src/fixtures';

const PLIERS = ['Combination Pliers', 'Long Nose Pliers', 'Pliers', 'Slip Joint Pliers'];

test.describe('Catalog search', () => {
  test.use({ role: 'guest' });

  test.beforeEach(async ({ homePage }) => {
    await homePage.open();
    await expect(homePage.products.cards).toHaveCount(9);
  });

  const pliersCases = [
    {
      id: 'CAT-01',
      title: 'should show the products whose name matches when a word is searched',
      term: 'pliers',
      tag: '@smoke',
    },
    {
      id: 'CAT-02',
      title: 'should find the same products when the search term is in upper case',
      term: 'PLIERS',
      tag: '@regression',
    },
    {
      id: 'CAT-03',
      title: 'should find the products when the beginning of a word is searched',
      term: 'plier',
      tag: '@regression',
    },
  ];

  for (const { id, title, term, tag } of pliersCases) {
    test(title, { tag: [tag], annotation: testCase(id) }, async ({ homePage }) => {
      await homePage.search(term);

      await expect.poll(() => homePage.products.namesInAlphabeticalOrder()).toEqual(PLIERS);
      await expect(homePage.searchCaption).toHaveText(`Searched for: ${term}`);
      await expect(homePage.searchResultCount).toHaveText(`4 products found for '${term}'`);
    });
  }

  test(
    'should show the no-results message when nothing matches the search',
    { tag: ['@regression'], annotation: testCase('CAT-04') },
    async ({ homePage }) => {
      await homePage.search('xyz123');

      await expect(homePage.searchResultCount).toHaveText("0 products found for 'xyz123'");
      await expect(homePage.products.noResults).toHaveText('There are no products found.');
      await expect(homePage.products.cards).toHaveCount(0);
    },
  );

  test(
    'should show the full catalog again when the search is reset',
    { tag: ['@regression'], annotation: testCase('CAT-05') },
    async ({ homePage }) => {
      await homePage.search('pliers');
      await expect.poll(() => homePage.products.namesInAlphabeticalOrder()).toEqual(PLIERS);

      await homePage.resetSearch();

      await expect(homePage.products.cards).toHaveCount(9);
      await expect(homePage.products.numberedButton(5)).toBeVisible();
      await expect(homePage.searchCaption).toHaveCount(0);
    },
  );

  test.fixme(
    'should find the product when its full name is searched',
    { tag: ['@regression'], annotation: [testCase('CAT-06'), knownBug('TS-048')] },
    async ({ homePage }) => {
      await homePage.search('Tape Measure 5m');

      await expect(homePage.products.names).toHaveText(['Tape Measure 5m']);
    },
  );

  test.fixme(
    'should show the matching products when a single character is searched',
    { tag: ['@regression'], annotation: [testCase('CAT-10'), knownBug('TS-049')] },
    async ({ homePage }) => {
      // Not `search()`: today the app sends no request for it, and waiting for one would fail before the assertion.
      await homePage.submitSearch('f');

      await expect(homePage.searchResultCount).toHaveText("4 products found for 'f'");
      await expect
        .poll(() => homePage.products.namesInAlphabeticalOrder())
        .toEqual([
          'Claw Hammer with Fiberglass Handle',
          'Flat-Head Wood Screws',
          'Safety Goggles',
          'Safety Helmet Face Shield',
        ]);
    },
  );

  test.fixme(
    'should list only the products within the price range when a word is searched',
    { tag: ['@regression'], annotation: [testCase('CAT-11'), knownBug('TS-055')] },
    async ({ homePage }) => {
      await homePage.search('drill');

      // The slider shows 1–100 after a search: Cordless Drill 20V ($125.23) and 18V ($119.24) are outside it.
      await expect
        .poll(() => homePage.products.namesInAlphabeticalOrder())
        .toEqual(['Cordless Drill 12V', 'Cordless Drill 24V']);
      // The count must agree with the list it describes.
      await expect(homePage.searchResultCount).toHaveText("2 products found for 'drill'");
    },
  );

  test.fixme(
    'should keep the search results when they are sorted by price',
    { tag: ['@regression'], annotation: [testCase('CAT-07'), knownBug('TS-047')] },
    async ({ homePage }) => {
      const found = (await (await homePage.search('hammer')).json()) as ProductList;
      await expect(homePage.products.cards).toHaveCount(found.data.length);

      await homePage.filters.sortBy('Price (Low - High)');

      const byPrice = [...found.data].sort((a, b) => a.price - b.price).map((product) => product.name);
      await expect(homePage.products.names).toHaveText(byPrice);
    },
  );

  test.fixme(
    'should clear the sort select when the search is reset',
    { tag: ['@regression'], annotation: [testCase('CAT-08'), knownBug('TS-050')] },
    async ({ homePage }) => {
      await homePage.filters.sortBy('Price (Low - High)');
      await homePage.search('pliers');
      await expect.poll(() => homePage.products.namesInAlphabeticalOrder()).toEqual(PLIERS);

      await homePage.resetSearch();

      await expect(homePage.searchCaption).toHaveCount(0);
      await expect(homePage.products.numberedButton(5)).toBeVisible();
      await expect(homePage.filters.sortSelect).toHaveValue('');
    },
  );

  test.fixme(
    'should show the full catalog when the search is reset after the eco filter was used',
    { tag: ['@regression'], annotation: [testCase('CAT-09'), knownBug('TS-051')] },
    async ({ homePage }) => {
      await homePage.filters.showOnlyEcoFriendly();
      await homePage.search('pliers');
      await expect.poll(() => homePage.products.namesInAlphabeticalOrder()).toEqual(PLIERS);

      await homePage.resetSearch();

      await expect(homePage.filters.ecoFriendly).not.toBeChecked();
      await expect(homePage.products.numberedButton(5)).toBeVisible();
    },
  );

  test.fixme(
    'should not list rentals when a rental product is searched',
    { tag: ['@regression'], annotation: [testCase('CAT-39'), knownBug('TS-066')] },
    async ({ homePage }) => {
      // Rentals live on /rentals only: the catalog on / always asks for is_rental=false, the search must follow it.
      const response = await homePage.search('crane');

      // Anchor: the search answered, so the empty list below is its result, not a failed request.
      expect(response.status()).toBe(200);
      await expect(homePage.searchResultCount).toHaveText("0 products found for 'crane'");
      await expect(homePage.products.noResults).toHaveText('There are no products found.');
      await expect(homePage.products.cards).toHaveCount(0);
    },
  );
});
