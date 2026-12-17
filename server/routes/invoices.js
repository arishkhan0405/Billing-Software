const express = require('express');
const { z } = require('zod');
const db = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const createInvoiceSchema = z.object({
  customer_id: z.coerce.number().int().positive().optional().nullable(),
  customer_name: z.string().trim().min(1, 'Customer name is required'),
  customer_phone: z.string().trim().optional().nullable(),
  discount_amount: z.coerce.number().min(0).default(0),
  payment_method: z.enum(['cash', 'upi', 'credit', 'partial']),
  paid_amount: z.coerce.number().min(0).default(0),
  upi_reference: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  delivery_required: z.boolean().default(false),
  delivery_address: z.string().trim().optional().nullable(),
  items: z
    .array(
      z.object({
        product_id: z.coerce.number().int().positive(),
        quantity: z.coerce.number().int().positive(),
        empty_returned_qty: z.coerce.number().int().min(0).default(0),
        unit_price: z.coerce.number().min(0).optional(),
        serial_number: z.string().trim().optional().nullable(),
      })
    )
    .min(1, 'At least one product item is required'),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { search, status, limit = 100 } = req.query;
    const conditions = [];
    const params = [];

    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(`(invoice_number ILIKE $${params.length} OR customer_name ILIKE $${params.length} OR COALESCE(customer_phone, '') ILIKE $${params.length})`);
    }
    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`payment_status = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(Math.min(Number(limit) || 100, 500));

    const result = await db.query(
      `SELECT i.*, u.name AS created_by_name
       FROM invoices i
       LEFT JOIN users u ON u.id = i.user_id
       ${where}
       ORDER BY i.created_at DESC, i.id DESC
       LIMIT $${params.length}`,
      params
    );
    return res.json({ invoices: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const invRes = await db.query(
      `SELECT i.*, u.name AS created_by_name, c.gstin AS customer_gstin, c.address AS customer_address
       FROM invoices i
       LEFT JOIN users u ON u.id = i.user_id
       LEFT JOIN customers c ON c.id = i.customer_id
       WHERE i.id = $1`,
      [id]
    );
    if (!invRes.rows[0]) return res.status(404).json({ error: 'Invoice not found' });

    const [itemsRes, paymentsRes, settingsRes, deliveryRes] = await Promise.all([
      db.query('SELECT * FROM invoice_items WHERE invoice_id = $1 ORDER BY id ASC', [id]),
      db.query('SELECT * FROM payments WHERE invoice_id = $1 ORDER BY created_at DESC', [id]),
      db.query('SELECT * FROM business_settings ORDER BY id ASC LIMIT 1'),
      db.query('SELECT * FROM deliveries WHERE invoice_id = $1 LIMIT 1', [id]),
    ]);

    return res.json({
      invoice: invRes.rows[0],
      items: itemsRes.rows,
      payments: paymentsRes.rows,
      settings: settingsRes.rows[0] || null,
      delivery: deliveryRes.rows[0] || null,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, async (req, res, next) => {
  const client = await db.getClient();
  try {
    const d = createInvoiceSchema.parse(req.body);

    await client.query('BEGIN');

    const settingsRes = await client.query('SELECT invoice_prefix FROM business_settings ORDER BY id ASC LIMIT 1');
    const prefix = settingsRes.rows[0]?.invoice_prefix || 'INV';

    // Lock and validate products
    let subtotal = 0;
    let gstTotal = 0;
    const preparedItems = [];

    for (const item of d.items) {
      const prodRes = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [item.product_id]);
      const prod = prodRes.rows[0];
      if (!prod) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: `Product ID ${item.product_id} not found` });
      }
      if (prod.stock_qty < item.quantity) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: `Insufficient stock for ${prod.name}. Available: ${prod.stock_qty}, Requested: ${item.quantity}`,
        });
      }

      const unitPrice = item.unit_price !== undefined ? item.unit_price : Number(prod.sale_price);
      const gstRate = Number(prod.gst_rate);
      const lineBase = Number((unitPrice * item.quantity).toFixed(2));
      const lineGst = Number(((lineBase * gstRate) / 100).toFixed(2));
      const lineTotal = Number((lineBase + lineGst).toFixed(2));

      subtotal = Number((subtotal + lineBase).toFixed(2));
      gstTotal = Number((gstTotal + lineGst).toFixed(2));

      preparedItems.push({
        product: prod,
        quantity: item.quantity,
        empty_returned_qty: item.empty_returned_qty || 0,
        unit_price: unitPrice,
        gst_rate: gstRate,
        gst_amount: lineGst,
        line_total: lineTotal,
        serial_number: item.serial_number || null,
      });
    }

    const totalAmount = Math.max(0, Number((subtotal - d.discount_amount + gstTotal).toFixed(2)));
    const cgst = Number((gstTotal / 2).toFixed(2));
    const sgst = Number((gstTotal - cgst).toFixed(2));

    let paidAmount = 0;
    if (d.payment_method === 'cash' || d.payment_method === 'upi') {
      paidAmount = totalAmount;
    } else if (d.payment_method === 'credit') {
      paidAmount = 0;
    } else if (d.payment_method === 'partial') {
      paidAmount = Math.min(totalAmount, Math.max(0, d.paid_amount));
    }

    const balanceAmount = Number((totalAmount - paidAmount).toFixed(2));
    const paymentStatus = balanceAmount <= 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';

    if (balanceAmount > 0 && !d.customer_id) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Please select a registered customer for Credit or Partial payment invoices',
      });
    }

    // Generate unique invoice number
    const seqRes = await client.query("SELECT nextval(pg_get_serial_sequence('invoices', 'id')) AS next_id");
    const nextId = seqRes.rows[0].next_id;
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const invoiceNumber = `${prefix}-${datePart}-${String(nextId).padStart(4, '0')}`;

    const invInsert = await client.query(
      `INSERT INTO invoices
       (id, invoice_number, customer_id, customer_name, customer_phone, user_id,
        subtotal, discount_amount, gst_amount, cgst_amount, sgst_amount, total_amount,
        paid_amount, balance_amount, payment_method, payment_status, upi_reference, notes, delivery_required)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       RETURNING *`,
      [
        nextId,
        invoiceNumber,
        d.customer_id || null,
        d.customer_name,
        d.customer_phone || null,
        req.user.id,
        subtotal,
        d.discount_amount,
        gstTotal,
        cgst,
        sgst,
        totalAmount,
        paidAmount,
        balanceAmount,
        d.payment_method,
        paymentStatus,
        d.upi_reference || null,
        d.notes || null,
        d.delivery_required,
      ]
    );
    const invoice = invInsert.rows[0];

    let delta19kgHeld = 0;
    let delta5kgHeld = 0;

    for (const item of preparedItems) {
      await client.query(
        `INSERT INTO invoice_items
         (invoice_id, product_id, product_name, category, hsn_code, quantity, empty_returned_qty, unit_price, gst_rate, gst_amount, line_total, serial_number)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [
          invoice.id,
          item.product.id,
          item.product.name,
          item.product.category,
          item.product.hsn_code,
          item.quantity,
          item.empty_returned_qty,
          item.unit_price,
          item.gst_rate,
          item.gst_amount,
          item.line_total,
          item.serial_number,
        ]
      );

      // Update product stock & empty cylinders
      await client.query(
        `UPDATE products
         SET stock_qty = stock_qty - $1,
             empty_qty = empty_qty + $2,
             updated_at = NOW()
         WHERE id = $3`,
        [item.quantity, item.empty_returned_qty, item.product.id]
      );

      if (item.product.category === 'gas_19kg') {
        delta19kgHeld += item.quantity - item.empty_returned_qty;
      } else if (item.product.category === 'gas_5kg') {
        delta5kgHeld += item.quantity - item.empty_returned_qty;
      }
    }

    // Update customer balance, empty cylinder holdings & ledger
    if (d.customer_id) {
      const custRes = await client.query('SELECT * FROM customers WHERE id = $1 FOR UPDATE', [d.customer_id]);
      const customer = custRes.rows[0];
      if (!customer) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Selected customer not found' });
      }

      const balAfterInvoice = Number((Number(customer.current_balance) + totalAmount).toFixed(2));
      await client.query(
        `INSERT INTO ledger_entries
         (customer_id, entry_type, reference_id, reference_number, debit_amount, credit_amount, balance_after, description)
         VALUES ($1, 'invoice', $2, $3, $4, 0, $5, $6)`,
        [d.customer_id, invoice.id, invoice.invoice_number, totalAmount, balAfterInvoice, `Sales Invoice ${invoice.invoice_number}`]
      );

      let finalBalance = balAfterInvoice;
      if (paidAmount > 0) {
        const payMethod = d.payment_method === 'upi' ? 'upi' : 'cash';
        const payRes = await client.query(
          `INSERT INTO payments (invoice_id, customer_id, amount, payment_method, reference_no, notes, recorded_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
          [invoice.id, d.customer_id, paidAmount, payMethod, d.upi_reference || null, `Payment on ${invoice.invoice_number}`, req.user.id]
        );
        finalBalance = Number((balAfterInvoice - paidAmount).toFixed(2));
        await client.query(
          `INSERT INTO ledger_entries
           (customer_id, entry_type, reference_id, reference_number, debit_amount, credit_amount, balance_after, description)
           VALUES ($1, 'payment', $2, $3, 0, $4, $5, $6)`,
          [
            d.customer_id,
            payRes.rows[0].id,
            invoice.invoice_number,
            paidAmount,
            finalBalance,
            `Payment (${payMethod.toUpperCase()}) for ${invoice.invoice_number}`,
          ]
        );
      }

      await client.query(
        `UPDATE customers
         SET current_balance = $1,
             empty_19kg_held = GREATEST(0, empty_19kg_held + $2),
             empty_5kg_held = GREATEST(0, empty_5kg_held + $3)
         WHERE id = $4`,
        [finalBalance, delta19kgHeld, delta5kgHeld, d.customer_id]
      );
    } else if (paidAmount > 0) {
      const payMethod = d.payment_method === 'upi' ? 'upi' : 'cash';
      await client.query(
        `INSERT INTO payments (invoice_id, amount, payment_method, reference_no, notes, recorded_by)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [invoice.id, paidAmount, payMethod, d.upi_reference || null, `Walk-in payment on ${invoice.invoice_number}`, req.user.id]
      );
    }

    // Create delivery record if required
    if (d.delivery_required) {
      await client.query(
        `INSERT INTO deliveries (invoice_id, customer_name, customer_phone, delivery_address, status)
         VALUES ($1, $2, $3, $4, 'pending')`,
        [invoice.id, d.customer_name, d.customer_phone || null, d.delivery_address || null]
      );
    }

    await client.query('COMMIT');
    return res.status(201).json({ invoice });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

router.post('/:id/payments', authenticate, async (req, res, next) => {
  const client = await db.getClient();
  try {
    const invoiceId = Number(req.params.id);
    const schema = z.object({
      amount: z.coerce.number().positive(),
      payment_method: z.enum(['cash', 'upi', 'bank']),
      reference_no: z.string().trim().optional().nullable(),
      notes: z.string().trim().optional().nullable(),
    });
    const d = schema.parse(req.body);

    await client.query('BEGIN');
    const invRes = await client.query('SELECT * FROM invoices WHERE id = $1 FOR UPDATE', [invoiceId]);
    const inv = invRes.rows[0];
    if (!inv) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Invoice not found' });
    }
    if (Number(inv.balance_amount) <= 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invoice is already fully paid' });
    }

    const applyAmount = Math.min(d.amount, Number(inv.balance_amount));
    const newPaid = Number((Number(inv.paid_amount) + applyAmount).toFixed(2));
    const newBal = Number((Number(inv.total_amount) - newPaid).toFixed(2));
    const newStatus = newBal <= 0 ? 'paid' : 'partial';

    await client.query(
      'UPDATE invoices SET paid_amount = $1, balance_amount = $2, payment_status = $3 WHERE id = $4',
      [newPaid, newBal, newStatus, invoiceId]
    );

    const payRes = await client.query(
      `INSERT INTO payments (invoice_id, customer_id, amount, payment_method, reference_no, notes, recorded_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [invoiceId, inv.customer_id, applyAmount, d.payment_method, d.reference_no || null, d.notes || `Balance payment for ${inv.invoice_number}`, req.user.id]
    );

    if (inv.customer_id) {
      const custRes = await client.query('SELECT current_balance FROM customers WHERE id = $1 FOR UPDATE', [inv.customer_id]);
      const currBal = Number(custRes.rows[0].current_balance);
      const nextCustBal = Math.max(0, Number((currBal - applyAmount).toFixed(2)));
      await client.query('UPDATE customers SET current_balance = $1 WHERE id = $2', [nextCustBal, inv.customer_id]);

      await client.query(
        `INSERT INTO ledger_entries
         (customer_id, entry_type, reference_id, reference_number, debit_amount, credit_amount, balance_after, description)
         VALUES ($1, 'payment', $2, $3, 0, $4, $5, $6)`,
        [
          inv.customer_id,
          payRes.rows[0].id,
          inv.invoice_number,
          applyAmount,
          nextCustBal,
          `Payment (${d.payment_method.toUpperCase()}) for ${inv.invoice_number}`,
        ]
      );
    }

    await client.query('COMMIT');
    return res.json({ payment: payRes.rows[0], balance_amount: newBal, payment_status: newStatus });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
