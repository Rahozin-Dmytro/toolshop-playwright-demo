import { expect, knownBug, test, testCase } from '../../../src/fixtures';

test.describe('Category page', () => {
  test.use({ role: 'guest' });

  test(
    'should list every product of the category when it is opened from the header menu',
    { tag: ['@regression'], annotation: testCase('CAT-33') },
    async ({ homePage, categoryPage, page }) => {
      await homePage.open();
      await expect(homePage.products.cards).toHaveCount(9);

      await homePage.header.openCategory('Power Tools');

      await expect(page).toHaveURL(/\/category\/power-tools$/);
      await expect(categoryPage.heading).toHaveText('Category: Power Tools');
      await expect(categoryPage.products.cards).toHaveCount(8);
      await expect(categoryPage.products.card('Random Orbit Sander')).toBeVisible();
      await expect(categoryPage.products.card('Cordless Drill 20V')).toBeVisible();
      await expect(categoryPage.products.card('Cordless Drill 18V')).toBeVisible();
    },
  );

  test(
    'should show only the products of a brand when the brand is checked on a category page',
    { tag: ['@regression'], annotation: testCase('CAT-34') },
    async ({ categoryPage }) => {
      await categoryPage.open('power-tools');
      await expect(categoryPage.products.cards).toHaveCount(8);

      await categoryPage.filters.check('MightyCraft Hardware');

      await expect
        .poll(() => categoryPage.products.namesInAlphabeticalOrder())
        .toEqual(['Belt Sander', 'Cordless Drill 12V']);
    },
  );

  test.fixme(
    'should link only to existing categories when the header Categories menu is opened',
    { tag: ['@regression'], annotation: [testCase('CAT-36'), knownBug('TS-053')] },
    async ({ homePage, categoryClient }) => {
      const rootCategories = (await categoryClient.listAndParse())
        .filter((category) => category.parent_id === null)
        .map((category) => category.name);
      await homePage.open();

      await homePage.header.categoriesMenu.click();

      await expect(homePage.header.categoryMenuLinks.getByText('Hand Tools', { exact: true })).toBeVisible();
      // Every menu item is an existing root category, or the Rentals page. Passes whichever way TS-053 is fixed:
      // the category added to the data, or the menu item removed.
      const known = [...rootCategories, 'Rentals'];
      await expect
        .poll(async () =>
          (await homePage.header.categoryMenuLinks.allTextContents())
            .map((label) => label.trim())
            .filter((label) => !known.includes(label)),
        )
        .toEqual([]);
    },
  );

  test.fixme(
    'should keep the sort on page 2 when a sorted category page is paged',
    { tag: ['@regression'], annotation: [testCase('CAT-35'), knownBug('TS-054')] },
    async ({ categoryPage }) => {
      await categoryPage.open('hand-tools');
      await categoryPage.filters.sortBy('Name (A - Z)');
      await expect(categoryPage.products.numberedButton(2)).toBeVisible();

      await categoryPage.products.goToPage(2);

      await expect(categoryPage.products.names).toHaveText([
        'Hammer',
        'Long Nose Pliers',
        'Measuring Tape',
        'Mini Screwdriver',
        'Open-end Spanners (Set)',
        'Phillips Screwdriver',
        'Pliers',
        'Sledgehammer',
        'Slip Joint Pliers',
      ]);
    },
  );
});
