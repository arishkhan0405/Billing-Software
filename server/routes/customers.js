const express = require('express');
const { z } = require('zod');
const db = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const customerSchema = z.object({
  name: z.string().trim().min(2, 'Customer name is required'),
  phone: z.string().trim().min(6, 'Phone number is required'),
  email: z.string().trim().optional().nullable(),
  gstin: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  customer_type: z.enum(['retail', 'commercial', 'dealer']).default('retail'),
  credit_limit: z.coerce.number().min(0).default(50000),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const search = (req.query.search || '').trim();
    let sql = 'SELECT * FROM customers';
    const params = [];
    if (search) {
      sql += ' WHERE name ILIKE $1 OR phone ILIKE $1 OR COALESCE(gstin, \'\') ILIKE $1';
      params.push(`%${search}%`);
    }
    sql += ' ORDER BY name ASC';
    const result = await db.query(sql, params);
    return res.json({ customers: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, async (req, res, next) => {
  try {
    const d = customerSchema.parse(req.body);
    const result = await db.query(
      `INSERT INTO customers (name, phone, email, gstin, address, customer_type, credit_limit)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [d.name, d.phone, d.email || null, d.gstin || null, d.address || null, d.customer_type, d.credit_limit]
    );
    return res.status(201).json({ customer: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const d = customerSchema.parse(req.body);
    const result = await db.query(
      `UPDATE customers
       SET name=$1, phone=$2, email=$3, gstin=$4, address=$5, customer_type=$6, credit_limit=$7
       WHERE id=$8 RETURNING *`,
      [d.name, d.phone, d.email || null, d.gstin || null, d.address || null, d.customer_type, d.credit_limit, id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Customer not found' });
    return res.json({ customer: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/ledger', authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const custRes = await db.query('SELECT * FROM customers WHERE id = $1', [id]);
    if (!custRes.rows[0]) return res.status(404).json({ error: 'Customer not found' });

    const [ledgerRes, invoicesRes] = await Promise.all([
      db.query(
        'SELECT * FROM ledger_entries WHERE customer_id = $1 ORDER BY created_at DESC, id DESC',
        [id]
      ),
      db.query(
        `SELECT id, invoice_number, total_amount, paid_amount, balance_amount, payment_status, created_at
         FROM invoices WHERE customer_id = $1 ORDER BY created_at DESC`,
        [id]
      ),
    ]);

    return res.json({
      customer: custRes.rows[0],
      ledger: ledgerRes.rows,
      invoices: invoicesRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/payment', authenticate, async (req, res, next) => {
  const client = await db.getClient();
  try {
    const customerId = Number(req.params.id);
    const schema = z.object({
      amount: z.coerce.number().positive('Payment amount must be greater than 0'),
      payment_method: z.enum(['cash', 'upi', 'bank']),
      reference_no: z.string().trim().optional().nullable(),
      notes: z.string().trim().optional().nullable(),
    });
    const d = schema.parse(req.body);

    await client.query('BEGIN');
    const custRes = await client.query('SELECT * FROM customers WHERE id = $1 FOR UPDATE', [customerId]);
    const customer = custRes.rows[0];
    if (!customer) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Customer not found' });
    }

    const newBalance = Math.max(0, Number(customer.current_balance) - d.amount);
    await client.query('UPDATE customers SET current_balance = $1 WHERE id = $2', [newBalance, customerId]);

    const payRes = await client.query(
      `INSERT INTO payments (customer_id, amount, payment_method, reference_no, notes, recorded_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [customerId, d.amount, d.payment_method, d.reference_no || null, d.notes || 'Ledger payment received', req.user.id]
    );

    await client.query(
      `INSERT INTO ledger_entries (customer_id, entry_type, reference_id, reference_number, debit_amount, credit_amount, balance_after, description)
       VALUES ($1, 'payment', $2, $3, 0, $4, $5, $6)`,
      [
        customerId,
        payRes.rows[0].id,
        d.reference_no || `PAY-${payRes.rows[0].id}`,
        d.amount,
        newBalance,
        `Payment via ${d.payment_method.toUpperCase()}${d.notes ? ` - ${d.notes}` : ''}`,
      ]
    );

    // Allocate payment to oldest unpaid/partial invoices
    let remaining = d.amount;
    const openInvoices = await client.query(
      `SELECT id, total_amount, paid_amount, balance_amount
       FROM invoices
       WHERE customer_id = $1 AND balance_amount > 0
       ORDER BY created_at ASC FOR UPDATE`,
      [customerId]
    );

    for (const inv of openInvoices.rows) {
      if (remaining <= 0) break;
      const due = Number(inv.balance_amount);
      const apply = Math.min(remaining, due);
      const updatedPaid = Number(inv.paid_amount) + apply;
      const updatedBal = Number((due - apply).toFixed(2));
      const status = updatedBal <= 0 ? 'paid' : 'partial';
      await client.query(
        'UPDATE invoices SET paid_amount = $1, balance_amount = $2, payment_status = $3 WHERE id = $4',
        [updatedPaid, updatedBal, status, inv.id]
      );
      remaining = Number((remaining - apply).toFixed(2));
    }

    await client.query('COMMIT');
    return res.status(201).json({ payment: payRes.rows[0], new_balance: newBalance });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
