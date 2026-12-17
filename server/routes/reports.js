const express = require('express');
const db = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

function getDateFilter(period) {
  if (period === 'daily') {
    return "created_at >= CURRENT_DATE";
  }
  if (period === 'weekly') {
    return "created_at >= CURRENT_DATE - INTERVAL '6 days'";
  }
  return "DATE_TRUNC('month', created_at) = DATE_TRUNC('month', CURRENT_DATE)";
}

router.get('/', authenticate, async (req, res, next) => {
  try {
    const period = ['daily', 'weekly', 'monthly'].includes(req.query.period)
      ? req.query.period
      : 'daily';

    const dateFilter = getDateFilter(period);
    const invDateFilter = dateFilter.replace(/created_at/g, 'i.created_at');

    const [summaryRes, byPaymentRes, byCategoryRes, trendRes, invoicesRes] = await Promise.all([
      db.query(
        `SELECT
           COUNT(*)::int AS invoice_count,
           COALESCE(SUM(subtotal), 0)::numeric(12,2) AS subtotal,
           COALESCE(SUM(discount_amount), 0)::numeric(12,2) AS discount_total,
           COALESCE(SUM(gst_amount), 0)::numeric(12,2) AS gst_total,
           COALESCE(SUM(total_amount), 0)::numeric(12,2) AS total_sales,
           COALESCE(SUM(paid_amount), 0)::numeric(12,2) AS total_collected,
           COALESCE(SUM(balance_amount), 0)::numeric(12,2) AS total_pending
         FROM invoices WHERE ${dateFilter}`
      ),
      db.query(
        `SELECT payment_method, COUNT(*)::int AS count, COALESCE(SUM(total_amount), 0)::numeric(12,2) AS amount
         FROM invoices WHERE ${dateFilter}
         GROUP BY payment_method ORDER BY amount DESC`
      ),
      db.query(
        `SELECT ii.category,
                COALESCE(SUM(ii.quantity), 0)::int AS qty_sold,
                COALESCE(SUM(ii.line_total), 0)::numeric(12,2) AS revenue
         FROM invoice_items ii
         JOIN invoices i ON i.id = ii.invoice_id
         WHERE ${invDateFilter}
         GROUP BY ii.category ORDER BY revenue DESC`
      ),
      db.query(
        `SELECT TO_CHAR(DATE_TRUNC('day', created_at), 'YYYY-MM-DD') AS label,
                COUNT(*)::int AS invoices,
                COALESCE(SUM(total_amount), 0)::numeric(12,2) AS sales
         FROM invoices WHERE ${dateFilter}
         GROUP BY DATE_TRUNC('day', created_at)
         ORDER BY DATE_TRUNC('day', created_at) ASC`
      ),
      db.query(
        `SELECT id, invoice_number, customer_name, subtotal, gst_amount, total_amount, paid_amount, balance_amount, payment_method, payment_status, created_at
         FROM invoices WHERE ${dateFilter}
         ORDER BY created_at DESC LIMIT 200`
      ),
    ]);

    return res.json({
      period,
      summary: summaryRes.rows[0],
      byPayment: byPaymentRes.rows,
      byCategory: byCategoryRes.rows,
      trend: trendRes.rows,
      invoices: invoicesRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
