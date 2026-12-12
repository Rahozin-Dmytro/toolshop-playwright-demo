import { expect, test, testCase } from '../../../src/fixtures';

test.describe('Rentals page', () => {
  test.use({ role: 'guest' });

  test(
    'should list only the rentals when the Rentals page is opened from the header menu',
    { tag: ['@regression'], annotation: testCase('CAT-37') },
    async ({ homePage, rentalsPage, page }) => {
      await homePage.open();
      await expect(homePage.products.cards).toHaveCount(9);

      await homePage.header.openCategory('Rentals');

      await expect(page).toHaveURL(/\/rentals$/);
      await expect(rentalsPage.heading).toBeVisible();
      await expect(rentalsPage.cards).toHaveCount(3);
      await expect
        .poll(() => rentalsPage.namesInAlphabeticalOrder())
        .toEqual(['Bulldozer', 'Crane', 'Excavator']);
    },
  );

  test(
    'should price a rental per hour with a duration instead of a quantity when it is opened',
    { tag: ['@regression'], annotation: testCase('CAT-45') },
    async ({ rentalsPage, productPage }) => {
      await rentalsPage.open();
      await expect(rentalsPage.cards).toHaveCount(3);

      await rentalsPage.openRental('Excavator');

      await expect(productPage.productName).toHaveText('Excavator');
      await expect(productPage.unitPrice).toHaveText('136.50');
      await expect(productPage.rentalPriceUnit).toBeVisible();
      await expect(productPage.rentalDuration).toHaveText('Duration (1 hour(s))');
      await expect(productPage.addToCartButton).toBeVisible();
      await expect(productPage.quantityInput).toBeHidden();
    },
  );
});
