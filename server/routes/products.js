const express = require('express');
const { z } = require('zod');
const db = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const productSchema = z.object({
  sku: z.string().trim().min(2),
  name: z.string().trim().min(2),
  category: z.enum(['gas_19kg', 'gas_5kg', 'battery', 'other']),
  brand: z.string().trim().optional().nullable(),
  unit: z.string().trim().default('Nos'),
  hsn_code: z.string().trim().optional().nullable(),
  sale_price: z.coerce.number().min(0),
  purchase_price: z.coerce.number().min(0).default(0),
  gst_rate: z.coerce.number().min(0).max(28).default(18),
  stock_qty: z.coerce.number().int().min(0).default(0),
  empty_qty: z.coerce.number().int().min(0).default(0),
  defective_qty: z.coerce.number().int().min(0).default(0),
  min_stock_alert: z.coerce.number().int().min(0).default(5),
  capacity_ah: z.string().trim().optional().nullable(),
  variety: z.string().trim().optional().nullable(),
  cylinder_number: z.string().trim().optional().nullable(),
  received_date: z.string().trim().optional().nullable(),
  warranty_months: z.coerce.number().int().min(0).default(0),
  voltage: z.string().trim().optional().nullable(),
});

router.get('/inventory-summary', authenticate, async (req, res, next) => {
  try {
    const [itemsRes, logsRes] = await Promise.all([
      db.query(
        `SELECT p.*,
                COALESCE(pur.qty_purchased, 0)::int + COALESCE(sin.qty_logged, 0)::int AS total_in,
                COALESCE(sold.qty_sold, 0)::int AS total_sold,
                COALESCE(sold.empty_ret, 0)::int AS total_empty_returned
         FROM products p
         LEFT JOIN (
           SELECT product_id, SUM(quantity) AS qty_purchased
           FROM purchase_items GROUP BY product_id
         ) pur ON pur.product_id = p.id
         LEFT JOIN (
           SELECT product_id, SUM(quantity_in) AS qty_logged
           FROM stock_in_logs GROUP BY product_id
         ) sin ON sin.product_id = p.id
         LEFT JOIN (
           SELECT product_id, SUM(quantity) AS qty_sold, SUM(empty_returned_qty) AS empty_ret
           FROM invoice_items GROUP BY product_id
         ) sold ON sold.product_id = p.id
         WHERE p.is_active = TRUE
         ORDER BY p.category ASC, p.name ASC`
      ),
      db.query(
        `SELECT l.*, p.name AS product_name, p.sku, p.category, p.variety, p.capacity_ah, u.name AS created_by_name
         FROM stock_in_logs l
         JOIN products p ON p.id = l.product_id
         LEFT JOIN users u ON u.id = l.created_by
         ORDER BY l.created_at DESC, l.id DESC LIMIT 50`
      ),
    ]);

    const items = itemsRes.rows;
    const gas19 = items.filter((i) => i.category === 'gas_19kg');
    const gas5 = items.filter((i) => i.category === 'gas_5kg');
    const batteries = items.filter((i) => i.category === 'battery');

    const summarize = (arr) => ({
      total_in: arr.reduce((s, i) => s + Number(i.total_in || 0), 0),
      total_sold: arr.reduce((s, i) => s + Number(i.total_sold || 0), 0),
      current_stock: arr.reduce((s, i) => s + Number(i.stock_qty || 0), 0),
      empty_stock: arr.reduce((s, i) => s + Number(i.empty_qty || 0), 0),
      defective_stock: arr.reduce((s, i) => s + Number(i.defective_qty || 0), 0),
    });

    return res.json({
      items,
      logs: logsRes.rows,
      summary: {
        gas_19kg: summarize(gas19),
        gas_5kg: summarize(gas5),
        battery: summarize(batteries),
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { category, search } = req.query;
    const conditions = ['is_active = TRUE'];
    const params = [];

    if (category && category !== 'all') {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(`(name ILIKE $${params.length} OR sku ILIKE $${params.length} OR COALESCE(brand, '') ILIKE $${params.length})`);
    }

    const result = await db.query(
      `SELECT * FROM products WHERE ${conditions.join(' AND ')} ORDER BY category ASC, name ASC`,
      params
    );
    return res.json({ products: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, async (req, res, next) => {
  try {
    const d = productSchema.parse(req.body);
    const result = await db.query(
      `INSERT INTO products
       (sku, name, category, brand, unit, hsn_code, sale_price, purchase_price, gst_rate, stock_qty, empty_qty, defective_qty, min_stock_alert, capacity_ah, variety, cylinder_number, received_date, warranty_months, voltage)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       RETURNING *`,
      [
        d.sku, d.name, d.category, d.brand || null, d.unit, d.hsn_code || null,
        d.sale_price, d.purchase_price, d.gst_rate, d.stock_qty, d.empty_qty,
        d.defective_qty, d.min_stock_alert, d.capacity_ah || null, d.variety || null,
        d.cylinder_number || null, d.received_date || null, d.warranty_months, d.voltage || null,
      ]
    );
    const created = result.rows[0];
    if (created && created.stock_qty > 0) {
      await db.query(
        `INSERT INTO stock_in_logs (product_id, quantity_in, empty_sent, notes, created_by)
         VALUES ($1, $2, 0, 'Initial / New Entry', $3)`,
        [created.id, created.stock_qty, req.user.id]
      );
    }
    return res.status(201).json({ product: created });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const d = productSchema.parse(req.body);
    const result = await db.query(
      `UPDATE products SET
       sku=$1, name=$2, category=$3, brand=$4, unit=$5, hsn_code=$6,
       sale_price=$7, purchase_price=$8, gst_rate=$9, stock_qty=$10, empty_qty=$11,
       defective_qty=$12, min_stock_alert=$13, capacity_ah=$14, variety=$15, cylinder_number=$16, received_date=$17, warranty_months=$18, voltage=$19,
       updated_at=NOW()
       WHERE id=$20 RETURNING *`,
      [
        d.sku, d.name, d.category, d.brand || null, d.unit, d.hsn_code || null,
        d.sale_price, d.purchase_price, d.gst_rate, d.stock_qty, d.empty_qty,
        d.defective_qty, d.min_stock_alert, d.capacity_ah || null, d.variety || null,
        d.cylinder_number || null, d.received_date || null, d.warranty_months, d.voltage || null,
        id,
      ]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Product not found' });
    return res.json({ product: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/adjust', authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      stock_delta: z.coerce.number().int().default(0),
      empty_delta: z.coerce.number().int().default(0),
      defective_delta: z.coerce.number().int().default(0),
    });
    const d = schema.parse(req.body);

    const current = await db.query('SELECT * FROM products WHERE id = $1', [id]);
    if (!current.rows[0]) return res.status(404).json({ error: 'Product not found' });
    const p = current.rows[0];

    const newStock = Math.max(0, p.stock_qty + d.stock_delta);
    const newEmpty = Math.max(0, p.empty_qty + d.empty_delta);
    const newDefective = Math.max(0, p.defective_qty + d.defective_delta);

    const result = await db.query(
      `UPDATE products SET stock_qty=$1, empty_qty=$2, defective_qty=$3, updated_at=NOW()
       WHERE id=$4 RETURNING *`,
      [newStock, newEmpty, newDefective, id]
    );
    return res.json({ product: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/stock-in', authenticate, async (req, res, next) => {
  const client = await db.getClient();
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      quantity_in: z.coerce.number().int().positive('Quantity must be at least 1'),
      empty_sent: z.coerce.number().int().min(0).default(0),
      supplier_name: z.string().trim().optional().nullable(),
      notes: z.string().trim().optional().nullable(),
    });
    const d = schema.parse(req.body);

    await client.query('BEGIN');
    const prodRes = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [id]);
    const prod = prodRes.rows[0];
    if (!prod) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Product not found' });
    }

    const updated = await client.query(
      `UPDATE products
       SET stock_qty = stock_qty + $1,
           empty_qty = GREATEST(0, empty_qty - $2),
           updated_at = NOW()
       WHERE id = $3 RETURNING *`,
      [d.quantity_in, d.empty_sent, id]
    );

    const logRes = await client.query(
      `INSERT INTO stock_in_logs (product_id, quantity_in, empty_sent, supplier_name, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [id, d.quantity_in, d.empty_sent, d.supplier_name || null, d.notes || null, req.user.id]
    );

    await client.query('COMMIT');
    return res.status(201).json({ product: updated.rows[0], log: logRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
