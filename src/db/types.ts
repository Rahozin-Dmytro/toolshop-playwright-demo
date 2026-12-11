/** Amounts of one invoice as stored, converted from the decimal strings mysql2 returns. */
export interface InvoiceTotals {
  subtotal: number;
  total: number;
  /** Σ unit_price × quantity over the invoice_items rows. */
  itemsSum: number;
}

export interface InvoiceLine {
  productName: string;
  quantity: number;
}

export interface CategoryCount {
  /** Slug of the root category; its subcategories' products are counted in it. */
  slug: string;
  count: number;
}

/** Credit card details as stored with an order. */
export interface StoredCreditCard {
  cardNumber: string;
  cvv: string | null;
}
