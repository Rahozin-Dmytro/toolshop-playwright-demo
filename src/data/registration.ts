import { dateYearsAgo } from './dates';
import { buildUser } from './user';

/** Address the postcode lookup completes: the forms ask for these three fields and fill street, city and state. */
export interface AddressLookupInput {
  /** ISO code, the option value of the Country select (e.g. `AT`). */
  country: string;
  postalCode: string;
  houseNumber: string;
}

/** A complete address typed by hand, for forms where the postcode lookup is switched off. */
export interface FullAddress extends AddressLookupInput {
  street: string;
  city: string;
  state: string;
}

/** Everything the registration form asks for. Street, city and state are filled by the postcode lookup. */
export interface RegistrationForm {
  firstName: string;
  lastName: string;
  /** `YYYY-MM-DD` */
  dob: string;
  address: AddressLookupInput;
  phone: string;
  email: string;
  password: string;
}

/** Austria: a 4-digit postal code is valid there, so the lookup and the server address check both pass. */
export const VIENNA_ADDRESS: AddressLookupInput = { country: 'AT', postalCode: '1010', houseNumber: '5' };

/**
 * Valid registration with a unique @example.com email and a random strong password; the customer is 30 years old.
 * Override only the field the test is about.
 */
export function buildRegistration(overrides: Partial<RegistrationForm> = {}): RegistrationForm {
  const user = buildUser();
  return {
    firstName: user.first_name,
    lastName: user.last_name,
    dob: dateYearsAgo(30),
    address: VIENNA_ADDRESS,
    phone: '0501234567',
    email: user.email,
    password: user.password,
    ...overrides,
  };
}
