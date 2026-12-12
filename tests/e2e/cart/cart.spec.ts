import { expect, test, testCase } from '../../../src/fixtures';

// Seeded catalog. Exact names matter: "Pliers" is also part of "Combination Pliers" and "Long Nose Pliers".
const COMBINATION_PLIERS = 'Combination Pliers'; // $14.15, in stock
const PLIERS = 'Pliers'; // $12.01, in stock

test.describe('Cart', () => {
  test(
    'should show the line price and the cart total when a product is added with quantity 2',
    { tag: ['@smoke'], annotation: testCase('CART-01') },
    async ({ homePage, productPage, cartPage, cleanup }) => {
      await test.step('Open the product from the catalog', async () => {
        await homePage.open();
        await homePage.search(COMBINATION_PLIERS);
        await homePage.products.openProduct(COMBINATION_PLIERS);
        await expect(productPage.productName).toHaveText(COMBINATION_PLIERS);
      });

      await test.step('Add 2 items to the cart', async () => {
        await productPage.addToCart(2);
        await expect(productPage.toast.message('Product added to shopping cart.')).toBeVisible();
        // The toast follows a successful POST /carts/{id}, so the cart exists: register it before any later assertion can fail.
        cleanup.cart(await cartPage.cartId());
        await expect(productPage.header.cartQuantity).toHaveText('2');
      });

      await test.step('Open the cart', async () => {
        await productPage.header.openCart();
        await expect(cartPage.quantityInput(COMBINATION_PLIERS)).toHaveValue('2');
      });

      await test.step('Check the prices', async () => {
        await expect(cartPage.linePrice(COMBINATION_PLIERS)).toHaveText('$28.30'); // 2 × $14.15
        await expect(cartPage.cartTotal).toHaveText('$28.30');
      });
    },
  );

  test(
    'should update the line price and the cart total when the quantity is changed',
    { tag: ['@regression'], annotation: testCase('CART-02') },
    async ({ seedCart, cartPage }) => {
      await test.step('Open a cart with 2 Combination Pliers and 1 Pliers', async () => {
        await seedCart([
          { name: COMBINATION_PLIERS, quantity: 2 },
          { name: PLIERS, quantity: 1 },
        ]);
        await cartPage.open();
        await expect(cartPage.linePrice(COMBINATION_PLIERS)).toHaveText('$28.30');
        await expect(cartPage.cartTotal).toHaveText('$40.31'); // $28.30 + $12.01
      });

      await test.step('Change the quantity of Combination Pliers to 3', async () => {
        await cartPage.setQuantity(COMBINATION_PLIERS, 3);
      });

      await test.step('Check the prices', async () => {
        await expect(cartPage.linePrice(COMBINATION_PLIERS)).toHaveText('$42.45'); // 3 × $14.15
        await expect(cartPage.linePrice(PLIERS)).toHaveText('$12.01');
        await expect(cartPage.cartTotal).toHaveText('$54.46'); // $42.45 + $12.01
      });
    },
  );

  test(
    'should show the empty cart message and hide the header cart link when the last item is removed',
    { tag: ['@regression'], annotation: testCase('CART-03') },
    async ({ seedCart, cartPage }) => {
      await test.step('Open a cart with 1 Combination Pliers', async () => {
        await seedCart([{ name: COMBINATION_PLIERS, quantity: 1 }]);
        await cartPage.open();
        await expect(cartPage.row(COMBINATION_PLIERS)).toBeVisible();
        await expect(cartPage.header.cartLink).toBeVisible();
      });

      await test.step('Remove the item', async () => {
        await cartPage.remove(COMBINATION_PLIERS);
      });

      await test.step('Check the empty cart', async () => {
        await expect(cartPage.emptyCartMessage).toBeVisible();
        // Absence only after the anchor above: the cart has re-rendered as empty.
        await expect(cartPage.header.cartLink).toBeHidden();
      });
    },
  );
});
