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
  /** A (most environmentally friendly) … E; the seed has no A. */
  co2_rating: string;
  category: { id: string; name: string; slug: string };
}

/** Query of GET /products (the filters the tests use). */
export interface ProductListQuery {
  /** `price,<min>,<max>`; both limits are included. */
  between?: string;
  by_category_slug?: string;
  /** Matches anywhere in the product name. */
  q?: string;
  /** `<column>,<asc|desc>`; documented columns: name, price (the UI also sorts by co2_rating). */
  sort?: string;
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

/** `payment_details` as the API takes it, per method: snake_case keys, every value a string (`{}` for cash on delivery). */
export type PaymentDetails = Record<string, string>;

/** Status of the invoice PDF job (GET /invoices/{number}/download-pdf-status). */
export type PdfStatus = 'NOT_INITIATED' | 'INITIATED' | 'IN_PROGRESS' | 'COMPLETED';

export type InvoiceStatus =
  'AWAITING_FULFILLMENT' | 'ON_HOLD' | 'AWAITING_SHIPMENT' | 'SHIPPED' | 'COMPLETED';

/**
 * Body of POST /invoices (signed-in customer) and PUT /invoices/{id}. The server computes the totals from the cart and
 * takes the owner from the token; `extra` lets a test send fields the API must ignore (`total`, `user_id`).
 */
export interface InvoiceRequest {
  billing_street: string;
  billing_city: string;
  billing_state: string;
  billing_country: string;
  billing_postal_code: string;
  cart_id: string;
  /** A string, not PaymentMethod: tests also send methods the API must refuse. */
  payment_method: string;
  payment_details: PaymentDetails;
  [extra: string]: string | number | PaymentDetails;
}

/** Body of POST /payment/check. No auth. */
export interface PaymentCheckRequest {
  payment_method: string;
  payment_details: PaymentDetails;
}

/** 422 body of /payment/check: `{message, errors}`, keys like `payment_details.cvv` (not the flat FormRequest shape). */
export interface ValidationError {
  message: string;
  errors: Record<string, string[]>;
}

/** Invoice as returned by POST /invoices, POST /invoices/guest and GET /invoices/{id} (only the fields the tests use). */
export interface Invoice {
  id: string;
  invoice_number: string;
  /** null for a guest order. */
  user_id: string | null;
  subtotal: number;
  total: number;
  /** Present on GET /invoices/{id}. */
  status?: InvoiceStatus;
  /** Present on GET /invoices/{id}; null if the order was stored without a payment. */
  payment?: { payment_method: PaymentMethod; payment_details: PaymentDetails } | null;
}

/** GET /invoices: the caller's invoices (an admin gets all), 15 per page, `total` = how many there are. */
export interface InvoiceList {
  data: Invoice[];
  total: number;
}
