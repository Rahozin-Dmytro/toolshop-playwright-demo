import { VIENNA_ADDRESS } from '../../../src/data/registration';
import { expect, test, testCase } from '../../../src/fixtures';
import type { AddressFormComponent } from '../../../src/components/AddressFormComponent';
import type { Locator } from '@playwright/test';
import { CART, proceedAsCustomer, profileStreet } from './steps';

// Billing address validation as the signed-in customer. No order is placed, so nothing is left in the database.
test.describe('Checkout billing address', () => {
  test.beforeEach(async ({ seedCart, cartPage, checkoutPage, userClient, customerToken }) => {
    const street = await profileStreet(userClient, customerToken);
    await seedCart(CART);
    await proceedAsCustomer(cartPage, checkoutPage, street);
  });

  const requiredFields: {
    id: string;
    title: string;
    field: (address: AddressFormComponent) => Locator;
  }[] = [
    {
      id: 'CHK-41',
      title: 'should keep the billing address step closed when the postal code is empty',
      field: (address) => address.postalCode,
    },
    {
      id: 'CHK-42',
      title: 'should keep the billing address step closed when the house number is empty',
      field: (address) => address.houseNumber,
    },
    {
      id: 'CHK-43',
      title: 'should keep the billing address step closed when the street is empty',
      field: (address) => address.street,
    },
    {
      id: 'CHK-44',
      title: 'should keep the billing address step closed when the city is empty',
      field: (address) => address.city,
    },
    {
      id: 'CHK-45',
      title: 'should keep the billing address step closed when the state is empty',
      field: (address) => address.state,
    },
  ];

  for (const { id, title, field } of requiredFields) {
    test(title, { tag: ['@regression'], annotation: testCase(id) }, async ({ page, checkoutPage }) => {
      // The lookup answers late (twice per entry) and would refill the field being emptied: switch it off.
      await page.route('**/postcode-lookup*', (route) =>
        route.fulfill({ status: 503, json: { message: 'Lookup unavailable' } }),
      );
      const { billingAddress } = checkoutPage;
      await billingAddress.fillAll({ ...VIENNA_ADDRESS, street: 'Teststrasse', city: 'Wien', state: 'Wien' });
      await expect(checkoutPage.proceedToPaymentButton).toBeEnabled();

      await billingAddress.empty(field(billingAddress));

      await expect(checkoutPage.proceedToPaymentButton).toBeDisabled();
    });
  }

  test(
    'should show the postal code format error when the postal code does not fit the country',
    { tag: ['@regression'], annotation: testCase('CHK-46') },
    async ({ checkoutPage }) => {
      await checkoutPage.billingAddress.fillAndLookUp({ country: 'AT', postalCode: 'ABC', houseNumber: '5' });

      await expect(checkoutPage.postcodeLookupError).toHaveText(
        'The postal code format is not valid for the selected country.',
      );
    },
  );
});
