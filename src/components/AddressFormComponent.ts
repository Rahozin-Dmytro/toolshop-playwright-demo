import type { Locator, Page } from '@playwright/test';
import type { AddressLookupInput, FullAddress } from '../data/registration';

/**
 * Address block shared by the registration form and checkout step 3 (same labels, same postcode lookup).
 * Once country, postal code and house number are all filled, the app calls GET /postcode-lookup and overwrites
 * street, city and state with the result (sometimes twice per change, with the same values).
 */
export class AddressFormComponent {
  readonly country: Locator;
  readonly postalCode: Locator;
  readonly houseNumber: Locator;
  readonly street: Locator;
  readonly city: Locator;
  readonly state: Locator;

  constructor(
    private readonly page: Page,
    root: Locator,
  ) {
    this.country = root.getByRole('combobox', { name: 'Country' });
    this.postalCode = root.getByRole('textbox', { name: 'Postal code' });
    this.houseNumber = root.getByRole('textbox', { name: 'House number' });
    this.street = root.getByRole('textbox', { name: 'Street' });
    this.city = root.getByRole('textbox', { name: 'City' });
    this.state = root.getByRole('textbox', { name: 'State' });
  }

  /**
   * Types every field by hand. Only for tests that switch the postcode lookup off: a working lookup overwrites
   * street, city and state, sometimes twice and after a delay.
   */
  async fillAll(address: FullAddress): Promise<void> {
    await this.country.selectOption(address.country);
    await this.postalCode.fill(address.postalCode);
    await this.houseNumber.fill(address.houseNumber);
    await this.street.fill(address.street);
    await this.city.fill(address.city);
    await this.state.fill(address.state);
  }

  /** Empties one of the fields and leaves it, as a user deleting the value would. */
  async empty(field: Locator): Promise<void> {
    await field.fill('');
    await field.press('Tab');
  }

  /** Enters country, postal code and house number; resolves when the lookup for exactly these values has answered. */
  async fillAndLookUp({ country, postalCode, houseNumber }: AddressLookupInput): Promise<void> {
    const lookup = this.page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname.endsWith('/postcode-lookup') &&
        url.searchParams.get('country') === country &&
        url.searchParams.get('postcode') === postalCode &&
        url.searchParams.get('house_number') === houseNumber
      );
    });
    await this.country.selectOption(country);
    await this.postalCode.fill(postalCode);
    await this.houseNumber.fill(houseNumber);
    await lookup;
  }
}
