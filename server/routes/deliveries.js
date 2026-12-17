const express = require('express');
const { z } = require('zod');
const db = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const status = req.query.status;
    let sql = `
      SELECT d.*, i.invoice_number, i.total_amount, i.payment_status
      FROM deliveries d
      JOIN invoices i ON i.id = d.invoice_id
    `;
    const params = [];
    if (status && status !== 'all') {
      params.push(status);
      sql += ' WHERE d.status = $1';
    }
    sql += ' ORDER BY d.created_at DESC, d.id DESC LIMIT 150';
    const result = await db.query(sql, params);
    return res.json({ deliveries: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['pending', 'out_for_delivery', 'delivered', 'cancelled']),
      driver_name: z.string().trim().optional().nullable(),
      driver_phone: z.string().trim().optional().nullable(),
      vehicle_number: z.string().trim().optional().nullable(),
      empty_collected: z.coerce.number().int().min(0).default(0),
      notes: z.string().trim().optional().nullable(),
    });
    const d = schema.parse(req.body);

    const dispatchedAt = d.status === 'out_for_delivery' ? 'COALESCE(dispatched_at, NOW())' : 'dispatched_at';
    const deliveredAt = d.status === 'delivered' ? 'NOW()' : 'delivered_at';

    const result = await db.query(
      `UPDATE deliveries
       SET status = $1,
           driver_name = COALESCE($2, driver_name),
           driver_phone = COALESCE($3, driver_phone),
           vehicle_number = COALESCE($4, vehicle_number),
           empty_collected = $5,
           notes = COALESCE($6, notes),
           dispatched_at = ${dispatchedAt},
           delivered_at = ${deliveredAt}
       WHERE id = $7
       RETURNING *`,
      [d.status, d.driver_name || null, d.driver_phone || null, d.vehicle_number || null, d.empty_collected, d.notes || null, id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Delivery record not found' });
    return res.json({ delivery: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
