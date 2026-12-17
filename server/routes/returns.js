const express = require('express');
const { z } = require('zod');
const db = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const returnSchema = z.object({
  invoice_id: z.coerce.number().int().positive().optional().nullable(),
  customer_id: z.coerce.number().int().positive().optional().nullable(),
  product_id: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().positive(),
  refund_amount: z.coerce.number().min(0),
  refund_mode: z.enum(['cash', 'upi', 'credit_adjust']).default('cash'),
  reason: z.string().trim().optional().nullable(),
  is_defective: z.boolean().default(false),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT sr.*, i.invoice_number, c.name AS customer_name, u.name AS created_by_name
       FROM sales_returns sr
       LEFT JOIN invoices i ON i.id = sr.invoice_id
       LEFT JOIN customers c ON c.id = sr.customer_id
       LEFT JOIN users u ON u.id = sr.created_by
       ORDER BY sr.created_at DESC, sr.id DESC LIMIT 100`
    );
    return res.json({ returns: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, async (req, res, next) => {
  const client = await db.getClient();
  try {
    const d = returnSchema.parse(req.body);
    await client.query('BEGIN');

    const prodRes = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [d.product_id]);
    const prod = prodRes.rows[0];
    if (!prod) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Product not found' });
    }

    const seqRes = await client.query("SELECT nextval(pg_get_serial_sequence('sales_returns', 'id')) AS next_id");
    const nextId = seqRes.rows[0].next_id;
    const returnNumber = `RET-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(nextId).padStart(4, '0')}`;

    const retRes = await client.query(
      `INSERT INTO sales_returns
       (id, return_number, invoice_id, customer_id, product_id, product_name, quantity, refund_amount, refund_mode, reason, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [nextId, returnNumber, d.invoice_id || null, d.customer_id || null, prod.id, prod.name, d.quantity, d.refund_amount, d.refund_mode, d.reason || null, req.user.id]
    );

    if (d.is_defective) {
      await client.query('UPDATE products SET defective_qty = defective_qty + $1, updated_at = NOW() WHERE id = $2', [d.quantity, prod.id]);
    } else {
      await client.query('UPDATE products SET stock_qty = stock_qty + $1, updated_at = NOW() WHERE id = $2', [d.quantity, prod.id]);
    }

    if (d.customer_id && d.refund_mode === 'credit_adjust' && d.refund_amount > 0) {
      const custRes = await client.query('SELECT current_balance FROM customers WHERE id = $1 FOR UPDATE', [d.customer_id]);
      if (custRes.rows[0]) {
        const nextBal = Math.max(0, Number((Number(custRes.rows[0].current_balance) - d.refund_amount).toFixed(2)));
        await client.query('UPDATE customers SET current_balance = $1 WHERE id = $2', [nextBal, d.customer_id]);
        await client.query(
          `INSERT INTO ledger_entries
           (customer_id, entry_type, reference_id, reference_number, debit_amount, credit_amount, balance_after, description)
           VALUES ($1, 'return', $2, $3, 0, $4, $5, $6)`,
          [d.customer_id, nextId, returnNumber, d.refund_amount, nextBal, `Sales Return ${returnNumber} (${prod.name})`]
        );
      }
    }

    await client.query('COMMIT');
    return res.status(201).json({ sales_return: retRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
