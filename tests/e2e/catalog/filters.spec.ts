import type { Page } from '@playwright/test';
import { expect, knownBug, test, testCase } from '../../../src/fixtures';

const HAMMERS = [
  'Claw Hammer',
  'Claw Hammer with Fiberglass Handle',
  'Claw Hammer with Shock Reduction Grip',
  'Court Hammer',
  'Hammer',
  'Sledgehammer',
  'Thor Hammer',
];

/** Routes the answer of the list request whose body contains `heldRange` and delivers it only after `after` has settled. */
async function holdListAnswer(
  page: Page,
  heldRange: string,
  after: Promise<unknown>,
): Promise<{ handled: Promise<void> }> {
  let finish: () => void = () => undefined;
  const handled = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route(
    (url) => url.pathname.endsWith('/products'),
    async (route) => {
      const request = route.request();
      if (request.method() !== 'QUERY' || !(request.postData() ?? '').includes(heldRange)) {
        await route.fallback();
        return;
      }
      try {
        // A failed fetch is a real error: it propagates and fails the test.
        const answer = await route.fetch();
        await after;
        try {
          await route.fulfill({ response: answer });
        } catch {
          // Only delivering can fail legitimately: the app has cancelled the request by now (a fix).
        }
      } finally {
        finish();
      }
    },
  );
  return { handled };
}

test.describe('Catalog filters', () => {
  test.use({ role: 'guest' });

  test.beforeEach(async ({ homePage }) => {
    await homePage.open();
    await expect(homePage.products.cards).toHaveCount(9);
  });

  test(
    'should show the products above $100 when the maximum price is raised to 200',
    { tag: ['@regression'], annotation: testCase('CAT-19') },
    async ({ homePage }) => {
      await homePage.filters.sortBy('Price (High - Low)');
      await homePage.setMaxPrice(200);

      await expect(homePage.products.names).toHaveText([
        'Workbench with Drawers',
        'Wooden Workbench',
        'Cordless Drill 20V',
        'Cordless Drill 18V',
        'Random Orbit Sander',
        'Drawer Tool Cabinet',
        'Tool Cabinet',
        'Circular Saw',
        'Belt Sander',
      ]);
    },
  );

  test(
    'should hide the products above the maximum when the maximum price is lowered to 20',
    { tag: ['@regression'], annotation: testCase('CAT-20') },
    async ({ homePage }) => {
      await homePage.filters.sortBy('Price (High - Low)');
      await homePage.setMaxPrice(20);

      await expect(homePage.products.names).toHaveText([
        'Court Hammer',
        'Ear Protection',
        'Sledgehammer',
        'Square Ruler',
        'Long Nose Pliers',
        'Combination Pliers',
        'Angled Spanner',
        'Mini Screwdriver',
        'Claw Hammer with Shock Reduction Grip',
      ]);
    },
  );

  test(
    'should hide the products below the minimum when the minimum price is raised to 21',
    { tag: ['@regression'], annotation: testCase('CAT-21') },
    async ({ homePage }) => {
      await homePage.filters.sortBy('Price (Low - High)');
      await homePage.setMinPrice(21);

      await expect(homePage.products.names).toHaveText([
        'Protective Gloves',
        'Swiss Woodcarving Chisels',
        'Safety Goggles',
        'Safety Helmet Face Shield',
        'Super-thin Protection Gloves',
        'Open-end Spanners (Set)',
        'Construction Helmet',
        'Wood Carving Chisels',
        'Cordless Drill 12V',
      ]);
    },
  );

  test.fixme(
    'should show the list of the last price range when the maximum is lowered twice quickly',
    { tag: ['@regression'], annotation: [testCase('CAT-22'), knownBug('TS-058')] },
    async ({ homePage, page }) => {
      await homePage.filters.sortBy('Price (High - Low)');

      const sixtyAnswered = page.waitForResponse(
        (response) =>
          response.request().method() === 'QUERY' &&
          (response.request().postData() ?? '').includes('"between":"price,1,60"'),
      );
      const { handled: eightyHandled } = await holdListAnswer(page, '"between":"price,1,80"', sixtyAnswered);

      await homePage.maxPriceHandle.press('PageDown');
      await homePage.maxPriceHandle.press('PageDown');
      const sixty = (await (await sixtyAnswered).json()) as { data: { name: string }[] };
      await eightyHandled;

      const expectedNames = sixty.data.map((product) => product.name);
      expect(expectedNames[0]).toBe('Sheet Sander');
      await expect(homePage.maxPriceHandle).toHaveAttribute('aria-valuenow', '60');
      await expect(homePage.products.names).toHaveText(expectedNames);
    },
  );

  test(
    'should show only the products of a category when the category is checked',
    { tag: ['@smoke'], annotation: testCase('CAT-24') },
    async ({ homePage }) => {
      await homePage.filters.check('Hammer');

      await expect.poll(() => homePage.products.namesInAlphabeticalOrder()).toEqual(HAMMERS);
    },
  );

  test(
    'should show the products of all subcategories when a parent category is checked',
    { tag: ['@regression'], annotation: testCase('CAT-25') },
    async ({ homePage }) => {
      await homePage.filters.check('Power Tools');

      await expect
        .poll(() => homePage.products.namesInAlphabeticalOrder())
        .toEqual(['Belt Sander', 'Circular Saw', 'Cordless Drill 12V', 'Cordless Drill 24V', 'Sheet Sander']);
      await expect(homePage.filters.checkbox('Grinder')).toBeChecked();
      await expect(homePage.filters.checkbox('Sander')).toBeChecked();
      await expect(homePage.filters.checkbox('Saw')).toBeChecked();
      await expect(homePage.filters.checkbox('Drill')).toBeChecked();
    },
  );

  test(
    'should show the products of both categories when two categories are checked',
    { tag: ['@regression'], annotation: testCase('CAT-26') },
    async ({ homePage }) => {
      await homePage.filters.check('Screwdriver');
      await homePage.filters.check('Wrench');

      await expect
        .poll(() => homePage.products.namesInAlphabeticalOrder())
        .toEqual([
          'Adjustable Wrench',
          'Angled Spanner',
          'Mini Screwdriver',
          'Open-end Spanners (Set)',
          'Phillips Screwdriver',
        ]);
    },
  );

  test(
    'should show only the products of a brand when the brand is checked',
    { tag: ['@regression'], annotation: testCase('CAT-27') },
    async ({ homePage }) => {
      await homePage.filters.check('MightyCraft Hardware');

      await expect
        .poll(() => homePage.products.namesInAlphabeticalOrder())
        .toEqual([
          'Belt Sander',
          'Bolt Cutters',
          'Chisels Set',
          'Claw Hammer',
          'Cordless Drill 12V',
          'Drawer Tool Cabinet',
          'Long Nose Pliers',
          'Screws',
          'Slip Joint Pliers',
        ]);
    },
  );

  test(
    'should show only the products that match both when a category and a brand are checked',
    { tag: ['@regression'], annotation: testCase('CAT-28') },
    async ({ homePage }) => {
      await homePage.filters.check('Pliers');
      await homePage.filters.check('MightyCraft Hardware');

      await expect
        .poll(() => homePage.products.namesInAlphabeticalOrder())
        .toEqual(['Bolt Cutters', 'Long Nose Pliers', 'Slip Joint Pliers']);
    },
  );

  test(
    'should show only the eco-friendly products when the eco filter is checked',
    { tag: ['@regression'], annotation: testCase('CAT-29') },
    async ({ homePage }) => {
      await homePage.filters.check('Other');
      await homePage.filters.showOnlyEcoFriendly();

      await expect
        .poll(() => homePage.products.namesInAlphabeticalOrder())
        .toEqual([
          'Construction Helmet',
          'Drawer Tool Cabinet',
          'Ear Protection',
          'Leather toolbelt',
          'Protective Gloves',
          'Safety Goggles',
          'Safety Helmet Face Shield',
          'Super-thin Protection Gloves',
          'Tool Cabinet',
        ]);
    },
  );

  test(
    'should show the no-results message when the checked category has no products',
    { tag: ['@regression'], annotation: testCase('CAT-30') },
    async ({ homePage }) => {
      await homePage.filters.check('Grinder');

      await expect(homePage.products.noResults).toHaveText('There are no products found.');
      await expect(homePage.products.cards).toHaveCount(0);
    },
  );

  test(
    'should show the full catalog again when the only checked category is unchecked',
    { tag: ['@regression'], annotation: testCase('CAT-31') },
    async ({ homePage }) => {
      await homePage.filters.check('Hammer');
      await expect(homePage.products.cards).toHaveCount(7);

      await homePage.filters.uncheck('Hammer');

      await expect(homePage.products.numberedButton(5)).toBeVisible();
      await expect(homePage.products.cards).toHaveCount(9);
    },
  );

  test(
    'should show the first page of the filtered list when a category is checked on page 3',
    { tag: ['@regression'], annotation: testCase('CAT-32') },
    async ({ homePage }) => {
      await homePage.products.goToPage(3);
      await expect(homePage.products.numberedItem(3)).toContainClass('active');

      await homePage.filters.check('Hammer');

      // Page 3 of the 7 hammers would be empty: the names prove page 1 was loaded.
      await expect.poll(() => homePage.products.namesInAlphabeticalOrder()).toEqual(HAMMERS);
      // 7 products fit on one page, so no page marker is left to show page 3.
      await expect(homePage.products.pagination).toBeHidden();
    },
  );
});
