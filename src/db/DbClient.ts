import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { CategoryCount, InvoiceLine, InvoiceTotals, StoredCreditCard } from './types';

/**
 * Read-only queries over the Toolshop database (account `qa_readonly`, SELECT only). Returns what is stored and never
 * asserts. Values come in as `?` parameters, and decimals (strings in mysql2) are converted to numbers here.
 */
export class DbClient {
  constructor(private readonly pool: Pool) {}

  async invoiceTotals(invoiceId: string): Promise<InvoiceTotals> {
    const row = await this.one(
      `SELECT i.subtotal, i.total, SUM(ii.unit_price * ii.quantity) AS items_sum
         FROM invoices i
         JOIN invoice_items ii ON ii.invoice_id = i.id
        WHERE i.id = ?
        GROUP BY i.id, i.subtotal, i.total`,
      [invoiceId],
      `invoice ${invoiceId} with items`,
    );
    return {
      subtotal: Number(row.subtotal),
      total: Number(row.total),
      itemsSum: Number(row.items_sum),
    };
  }

  async invoiceLines(invoiceId: string): Promise<InvoiceLine[]> {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT p.name, ii.quantity
         FROM invoice_items ii
         JOIN products p ON p.id = ii.product_id
        WHERE ii.invoice_id = ?
        ORDER BY p.name`,
      [invoiceId],
    );
    return rows.map((row) => ({ productName: String(row.name), quantity: Number(row.quantity) }));
  }

  /** Non-rental products per root category; a product belongs to the root of its subcategory. */
  async productCountsByRootCategory(): Promise<CategoryCount[]> {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT root.slug, COUNT(*) AS product_count
         FROM products p
         JOIN categories child ON child.id = p.category_id
         JOIN categories root ON root.id = child.parent_id
        WHERE p.is_rental = 0
        GROUP BY root.slug
        ORDER BY root.slug`,
    );
    return rows.map((row) => ({ slug: String(row.slug), count: Number(row.product_count) }));
  }

  async passwordHashOf(email: string): Promise<string> {
    const row = await this.one('SELECT password FROM users WHERE email = ?', [email], `user ${email}`);
    return String(row.password);
  }

  /**
   * What is stored of the card that paid the invoice. Reads `*` and treats a missing row or column as "not stored",
   * so any fix of TS-029 (masking, dropping the CVV column, not keeping the details) reads as an empty value.
   */
  async creditCardDetailsOf(invoiceId: string): Promise<StoredCreditCard> {
    const payment = await this.one(
      'SELECT payment_details_id FROM payments WHERE invoice_id = ?',
      [invoiceId],
      `payment of invoice ${invoiceId}`,
    );
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      'SELECT * FROM payment_credit_card_details WHERE id = ?',
      [String(payment.payment_details_id ?? '')],
    );
    const [card] = rows;
    return {
      cardNumber: card?.credit_card_number == null ? '' : String(card.credit_card_number),
      cvv: card?.cvv == null ? null : String(card.cvv),
    };
  }

  private async one(sql: string, params: string[], what: string): Promise<RowDataPacket> {
    const [rows] = await this.pool.execute<RowDataPacket[]>(sql, params);
    const [row] = rows;
    if (!row) throw new Error(`DB: no row for ${what}`);
    return row;
  }
}
