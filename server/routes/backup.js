const express = require('express');
const db = require('../db/pool');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

const BACKUP_TABLES = [
  'business_settings',
  'customers',
  'products',
  'invoices',
  'invoice_items',
  'payments',
  'ledger_entries',
  'purchases',
  'purchase_items',
  'sales_returns',
  'deliveries',
];

router.get('/logs', authenticate, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT b.*, u.name AS created_by_name
       FROM backup_logs b
       LEFT JOIN users u ON u.id = b.created_by
       ORDER BY b.created_at DESC LIMIT 30`
    );
    return res.json({ logs: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/export', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const data = {};
    let totalRecords = 0;

    for (const table of BACKUP_TABLES) {
      const result = await db.query(`SELECT * FROM ${table} ORDER BY id ASC`);
      data[table] = result.rows;
      totalRecords += result.rows.length;
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `lpg-battery-backup-${timestamp}.json`;

    await db.query(
      `INSERT INTO backup_logs (backup_type, file_name, record_count, created_by)
       VALUES ('json_snapshot', $1, $2, $3)`,
      [fileName, totalRecords, req.user.id]
    );

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    return res.send(
      JSON.stringify(
        {
          version: '1.0',
          exported_at: new Date().toISOString(),
          record_count: totalRecords,
          tables: data,
        },
        null,
        2
      )
    );
  } catch (err) {
    return next(err);
  }
});

router.post('/restore', authenticate, requireRole('admin'), async (req, res, next) => {
  const client = await db.getClient();
  try {
    const payload = req.body;
    if (!payload || !payload.tables || typeof payload.tables !== 'object') {
      return res.status(400).json({ error: 'Invalid backup file format' });
    }

    await client.query('BEGIN');

    // Truncate in reverse dependency order
    const reverseTables = [...BACKUP_TABLES].reverse();
    await client.query(`TRUNCATE TABLE ${reverseTables.join(', ')} RESTART IDENTITY CASCADE`);

    let restoredCount = 0;
    for (const table of BACKUP_TABLES) {
      const rows = payload.tables[table];
      if (!Array.isArray(rows) || rows.length === 0) continue;

      const columns = Object.keys(rows[0]);
      const colSql = columns.map((c) => `"${c}"`).join(', ');
      const placeholders = columns.map((_, idx) => `$${idx + 1}`).join(', ');

      for (const row of rows) {
        const values = columns.map((c) => row[c]);
        await client.query(`INSERT INTO ${table} (${colSql}) VALUES (${placeholders})`, values);
        restoredCount += 1;
      }

      // Reset serial sequence
      await client.query(
        `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1), true)`
      );
    }

    await client.query(
      `INSERT INTO backup_logs (backup_type, file_name, record_count, created_by)
       VALUES ('restore', 'manual_restore.json', $1, $2)`,
      [restoredCount, req.user.id]
    );

    await client.query('COMMIT');
    return res.json({ message: 'Database restored successfully', restored_records: restoredCount });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
