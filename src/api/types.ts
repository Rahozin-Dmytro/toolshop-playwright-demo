export interface Credentials {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: 'bearer';
  /** Seconds; Toolshop issues 300-second tokens. */
  expires_in: number;
}

export interface Address {
  street?: string;
  house_number?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
}

/** Body of POST /users/register. */
export interface NewUser extends Credentials {
  first_name: string;
  last_name: string;
  dob?: string;
  phone?: string;
  address?: Address;
}

/** User as returned by register, GET /users/{id} and GET /users/me (no password). */
export interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  /** Present on GET /users/me; fields the registration did not save are null. */
  address?: Address;
}

/** User created for one test: the API record plus the password needed to log in. */
export interface TestUser extends User {
  password: string;
}

/** Body of POST /brands. Both fields are required; slug: letters, digits, dashes, underscores; unique. */
export interface NewBrand {
  name: string;
  slug: string;
}

/** Brand as returned by POST /brands (201) and GET /brands/{id}; the id of a brand created via API is a lowercase ULID. */
export interface Brand extends NewBrand {
  id: string;
}

/** Category as listed by GET /categories (only the fields the tests use). */
export interface Category {
  id: string;
  name: string;
  slug: string;
  /** null for a root category (Hand Tools, Power Tools, Other). */
  parent_id: string | null;
}

/** Product as listed by GET /products and /products/search (only the fields the tests use). */
export interface Product {
  id: string;
  name: string;
  price: number;
  in_stock: boolean;
  category: { id: string; name: string; slug: string };
}

/** Query of GET /products (the filters the tests use). */
export interface ProductListQuery {
  /** `price,<min>,<max>`; both limits are included. */
  between?: string;
  by_category_slug?: string;
  page?: number;
}

/** One page of a product list (9 items per page). */
export interface ProductList {
  current_page: number;
  last_page: number;
  total: number;
  data: Product[];
}

/** Cart as returned by POST /carts (201). Carts are anonymous: anyone with the id can read or change them. */
export interface Cart {
  id: string;
}

/** Body of POST /carts/{id}. Adding a product that is already in the cart adds up the quantities. */
export interface CartItem {
  product_id: string;
  /** 1..99 */
  quantity: number;
}

/** GET /postcode-lookup result. The local driver is a seeded fake: the same country + postcode always gives the same address. */
export interface PostcodeLookup {
  street: string;
  house_number: string;
  city: string;
  state: string;
  country: string;
  postcode: string;
}

export type PaymentMethod =
  'bank-transfer' | 'cash-on-delivery' | 'credit-card' | 'buy-now-pay-later' | 'gift-card';

/** Invoice as returned by POST /invoices, POST /invoices/guest and GET /invoices/{id} (only the fields the tests use). */
export interface Invoice {
  id: string;
  invoice_number: string;
  /** null for a guest order. */
  user_id: string | null;
  total: number;
  /** Present on GET /invoices/{id}; null if the order was stored without a payment. */
  payment?: { payment_method: PaymentMethod } | null;
}
