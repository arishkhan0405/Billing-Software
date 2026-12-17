const express = require('express');
const db = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const [
      todaySalesRes,
      monthSalesRes,
      customersRes,
      pendingRes,
      gasStockRes,
      batteryStockRes,
      lowStockRes,
      recentInvoicesRes,
      pendingDeliveriesRes,
    ] = await Promise.all([
      db.query(
        `SELECT COALESCE(SUM(total_amount), 0)::numeric(12,2) AS total, COUNT(*)::int AS count
         FROM invoices WHERE created_at >= CURRENT_DATE`
      ),
      db.query(
        `SELECT COALESCE(SUM(total_amount), 0)::numeric(12,2) AS total, COUNT(*)::int AS count
         FROM invoices WHERE DATE_TRUNC('month', created_at) = DATE_TRUNC('month', CURRENT_DATE)`
      ),
      db.query('SELECT COUNT(*)::int AS total FROM customers'),
      db.query(
        `SELECT COALESCE(SUM(current_balance), 0)::numeric(12,2) AS total_due,
                COUNT(*) FILTER (WHERE current_balance > 0)::int AS due_customers
         FROM customers`
      ),
      db.query(
        `SELECT
           COALESCE(SUM(stock_qty) FILTER (WHERE category IN ('gas_19kg', 'gas_5kg')), 0)::int AS filled_cylinders,
           COALESCE(SUM(empty_qty) FILTER (WHERE category IN ('gas_19kg', 'gas_5kg')), 0)::int AS empty_cylinders,
           COALESCE(SUM(stock_qty) FILTER (WHERE category = 'gas_19kg'), 0)::int AS filled_19kg,
           COALESCE(SUM(stock_qty) FILTER (WHERE category = 'gas_5kg'), 0)::int AS filled_5kg
         FROM products WHERE is_active = TRUE`
      ),
      db.query(
        `SELECT COALESCE(SUM(stock_qty), 0)::int AS total_batteries
         FROM products WHERE category = 'battery' AND is_active = TRUE`
      ),
      db.query(
        `SELECT id, sku, name, category, stock_qty, min_stock_alert
         FROM products
         WHERE is_active = TRUE AND stock_qty <= min_stock_alert
         ORDER BY stock_qty ASC LIMIT 8`
      ),
      db.query(
        `SELECT id, invoice_number, customer_name, total_amount, paid_amount, balance_amount, payment_method, payment_status, created_at
         FROM invoices ORDER BY created_at DESC LIMIT 8`
      ),
      db.query(
        `SELECT COUNT(*)::int AS count FROM deliveries WHERE status IN ('pending', 'out_for_delivery')`
      ),
    ]);

    return res.json({
      todaySales: todaySalesRes.rows[0],
      monthSales: monthSalesRes.rows[0],
      totalCustomers: customersRes.rows[0].total,
      pendingPayments: pendingRes.rows[0],
      gasStock: gasStockRes.rows[0],
      batteryStock: batteryStockRes.rows[0],
      lowStockItems: lowStockRes.rows,
      recentInvoices: recentInvoicesRes.rows,
      pendingDeliveriesCount: pendingDeliveriesRes.rows[0].count,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
