import type { SortOption } from '../../../src/components/CatalogFiltersComponent';
import { expect, knownBug, test, testCase } from '../../../src/fixtures';

const PRICE_ASC_PAGE_2 = [
  'Measuring Tape',
  'Thor Hammer',
  'Claw Hammer',
  'Pliers',
  'Wood Saw',
  'Hammer',
  'Tape Measure 5m',
  'Chisels Set',
  'Claw Hammer with Shock Reduction Grip',
];

const NAME_ASC_PAGE_1 = [
  'Adjustable Wrench',
  'Angled Spanner',
  'Belt Sander',
  'Bolt Cutters',
  'Chisels Set',
  'Circular Saw',
  'Claw Hammer',
  'Claw Hammer with Fiberglass Handle',
  'Claw Hammer with Shock Reduction Grip',
];

test.describe('Catalog sort', () => {
  test.use({ role: 'guest' });

  test.beforeEach(async ({ homePage }) => {
    await homePage.open();
    await expect(homePage.products.cards).toHaveCount(9);
  });

  const sortCases: { id: string; title: string; option: SortOption; first: string[]; tag: string }[] = [
    {
      id: 'CAT-12',
      title: 'should list the cheapest products first when sorted by price from low to high',
      option: 'Price (Low - High)',
      first: [
        'Washers',
        'Flat-Head Wood Screws',
        'M4 Nuts',
        'Phillips Screwdriver',
        'Nuts and bolts',
        'Screws',
        'Tape Measure 7.5m',
        'Cross-head screws',
        'Slip Joint Pliers',
      ],
      tag: '@smoke',
    },
    {
      id: 'CAT-13',
      title: 'should list the most expensive products first when sorted by price from high to low',
      option: 'Price (High - Low)',
      first: [
        'Drawer Tool Cabinet',
        'Tool Cabinet',
        'Circular Saw',
        'Belt Sander',
        'Cordless Drill 24V',
        'Leather toolbelt',
        'Sheet Sander',
        'Bolt Cutters',
        'Cordless Drill 12V',
      ],
      tag: '@regression',
    },
    {
      id: 'CAT-14',
      title: 'should list the products alphabetically when sorted by name from A to Z',
      option: 'Name (A - Z)',
      first: NAME_ASC_PAGE_1,
      tag: '@regression',
    },
    {
      id: 'CAT-15',
      title: 'should list the products in reverse alphabetical order when sorted by name from Z to A',
      option: 'Name (Z - A)',
      first: [
        'Wood Saw',
        'Wood Carving Chisels',
        'Washers',
        'Tool Cabinet',
        'Thor Hammer',
        'Tape Measure 7.5m',
        'Tape Measure 5m',
        'Swiss Woodcarving Chisels',
        'Super-thin Protection Gloves',
      ],
      tag: '@regression',
    },
  ];

  for (const { id, title, option, first, tag } of sortCases) {
    test(title, { tag: [tag], annotation: testCase(id) }, async ({ homePage }) => {
      await homePage.filters.sortBy(option);

      await expect(homePage.products.names).toHaveText(first);
    });
  }

  test(
    'should continue the price order on page 2 when the next page is opened',
    { tag: ['@regression'], annotation: testCase('CAT-16') },
    async ({ homePage }) => {
      await homePage.filters.sortBy('Price (Low - High)');

      await homePage.products.goToNextPage();

      await expect(homePage.products.names).toHaveText(PRICE_ASC_PAGE_2);
      await expect(homePage.products.numberedItem(2)).toContainClass('active');
    },
  );

  test.fixme(
    'should mark page 1 as current when the sort changes on page 3',
    { tag: ['@regression'], annotation: [testCase('CAT-18'), knownBug('TS-052')] },
    async ({ homePage }) => {
      await homePage.products.goToPage(3);
      await expect(homePage.products.numberedItem(3)).toContainClass('active');

      await homePage.filters.sortBy('Name (A - Z)');

      await expect(homePage.products.names).toHaveText(NAME_ASC_PAGE_1);
      await expect(homePage.products.numberedItem(1)).toContainClass('active');
    },
  );
});
