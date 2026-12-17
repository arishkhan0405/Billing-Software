const express = require('express');
const { z } = require('zod');
const db = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const purchaseSchema = z.object({
  supplier_name: z.string().trim().min(2),
  supplier_phone: z.string().trim().optional().nullable(),
  supplier_gstin: z.string().trim().optional().nullable(),
  paid_amount: z.coerce.number().min(0).default(0),
  notes: z.string().trim().optional().nullable(),
  items: z
    .array(
      z.object({
        product_id: z.coerce.number().int().positive(),
        quantity: z.coerce.number().int().positive(),
        empty_sent_qty: z.coerce.number().int().min(0).default(0),
        unit_cost: z.coerce.number().min(0),
      })
    )
    .min(1),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT p.*, u.name AS created_by_name
       FROM purchases p
       LEFT JOIN users u ON u.id = p.created_by
       ORDER BY p.created_at DESC, p.id DESC LIMIT 100`
    );
    return res.json({ purchases: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, async (req, res, next) => {
  const client = await db.getClient();
  try {
    const d = purchaseSchema.parse(req.body);
    await client.query('BEGIN');

    let subtotal = 0;
    let gstAmount = 0;
    const prepared = [];

    for (const item of d.items) {
      const prodRes = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [item.product_id]);
      const prod = prodRes.rows[0];
      if (!prod) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: `Product ID ${item.product_id} not found` });
      }
      const lineBase = Number((item.unit_cost * item.quantity).toFixed(2));
      const lineGst = Number(((lineBase * Number(prod.gst_rate)) / 100).toFixed(2));
      const lineTotal = Number((lineBase + lineGst).toFixed(2));
      subtotal = Number((subtotal + lineBase).toFixed(2));
      gstAmount = Number((gstAmount + lineGst).toFixed(2));
      prepared.push({ prod, ...item, lineTotal });
    }

    const totalAmount = Number((subtotal + gstAmount).toFixed(2));
    const paid = Math.min(totalAmount, d.paid_amount);
    const status = paid >= totalAmount ? 'paid' : paid > 0 ? 'partial' : 'unpaid';

    const seqRes = await client.query("SELECT nextval(pg_get_serial_sequence('purchases', 'id')) AS next_id");
    const nextId = seqRes.rows[0].next_id;
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const purchaseNumber = `PUR-${datePart}-${String(nextId).padStart(4, '0')}`;

    const purRes = await client.query(
      `INSERT INTO purchases
       (id, purchase_number, supplier_name, supplier_phone, supplier_gstin, subtotal, gst_amount, total_amount, paid_amount, payment_status, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [nextId, purchaseNumber, d.supplier_name, d.supplier_phone || null, d.supplier_gstin || null, subtotal, gstAmount, totalAmount, paid, status, d.notes || null, req.user.id]
    );

    for (const item of prepared) {
      await client.query(
        `INSERT INTO purchase_items (purchase_id, product_id, product_name, quantity, empty_sent_qty, unit_cost, gst_rate, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [nextId, item.prod.id, item.prod.name, item.quantity, item.empty_sent_qty, item.unit_cost, item.prod.gst_rate, item.lineTotal]
      );

      await client.query(
        `UPDATE products
         SET stock_qty = stock_qty + $1,
             empty_qty = GREATEST(0, empty_qty - $2),
             purchase_price = $3,
             updated_at = NOW()
         WHERE id = $4`,
        [item.quantity, item.empty_sent_qty, item.unit_cost, item.prod.id]
      );
    }

    await client.query('COMMIT');
    return res.status(201).json({ purchase: purRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
