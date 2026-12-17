const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool } = require('./pool');

async function initDatabase() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schemaSql);
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS variety VARCHAR(60)`);
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS cylinder_number VARCHAR(80)`);
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS received_date DATE`);

  // Ensure default business settings
  const settingsRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM business_settings');
  if (settingsRes.rows[0].cnt === 0) {
    await pool.query(
      `INSERT INTO business_settings (company_name, tagline, gstin, phone, email, address, state_name, invoice_prefix)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        'BlueFlame LPG & Power Solutions',
        'Authorized Commercial LPG & Battery Distributor',
        '27AABCU9603R1ZM',
        '+91 98765 43210',
        'billing@blueflamepower.in',
        'Plot 42, Industrial Estate, Main Road, Pune - 411001',
        'Maharashtra',
        'INV',
      ]
    );
  }

  // Ensure default Admin and Staff users
  const usersRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM users');
  if (usersRes.rows[0].cnt === 0) {
    const adminHash = await bcrypt.hash('admin123', 10);
    const staffHash = await bcrypt.hash('staff123', 10);
    await pool.query(
      `INSERT INTO users (name, username, password_hash, role) VALUES
       ('System Admin', 'admin', $1, 'admin'),
       ('Counter Staff', 'staff', $2, 'staff')`,
      [adminHash, staffHash]
    );
  }

  // Seed initial products (19 KG Commercial, 5 KG Gas, Batteries, Other) if empty
  const prodRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM products');
  if (prodRes.rows[0].cnt === 0) {
    await pool.query(
      `INSERT INTO products
        (sku, name, category, brand, unit, hsn_code, sale_price, purchase_price, gst_rate, stock_qty, empty_qty, defective_qty, min_stock_alert, capacity_ah, variety, warranty_months, voltage)
       VALUES
        ('LPG-19KG-COM', '19 KG Commercial LPG Cylinder (Refill)', 'gas_19kg', 'Indane / HP', 'Cyl', '27111900', 1750.00, 1580.00, 18.00, 48, 22, 1, 10, NULL, NULL, 0, NULL),
        ('LPG-19KG-NEW', '19 KG Commercial Cylinder (New + Deposit)', 'gas_19kg', 'Indane / HP', 'Cyl', '27111900', 3650.00, 3200.00, 18.00, 15, 0, 0, 5, NULL, NULL, 0, NULL),
        ('LPG-5KG-FTL', '5 KG FTL Gas Cylinder (Refill)', 'gas_5kg', 'BharatGas', 'Cyl', '27111900', 520.00, 440.00, 5.00, 60, 18, 0, 12, NULL, NULL, 0, NULL),
        ('LPG-5KG-NEW', '5 KG Gas Cylinder (New Connection)', 'gas_5kg', 'BharatGas', 'Cyl', '27111900', 1650.00, 1400.00, 5.00, 20, 0, 0, 5, NULL, NULL, 0, NULL),
        ('BAT-EX-150', 'Exide InvaTubular IT500 150Ah Inverter Battery', 'battery', 'Exide', 'Nos', '85072000', 14200.00, 12400.00, 28.00, 14, 0, 0, 4, '150Ah', 'Inverter Battery', 60, '12V'),
        ('BAT-LUM-200', 'Luminous RedCharge RC 25000 200Ah Battery', 'battery', 'Luminous', 'Nos', '85072000', 17800.00, 15600.00, 28.00, 9, 0, 0, 3, '200Ah', 'Inverter Battery', 48, '12V'),
        ('BAT-AM-35', 'Amaron Flo 35Ah Car Battery', 'battery', 'Amaron', 'Nos', '85071000', 4600.00, 3950.00, 28.00, 18, 0, 1, 5, '35Ah', 'Automotive / Car', 48, '12V'),
        ('ACC-REG-COM', 'Commercial High-Pressure LPG Regulator', 'other', 'SuperFlame', 'Nos', '84818090', 450.00, 310.00, 18.00, 35, 0, 0, 8, NULL, NULL, 12, NULL),
        ('ACC-HOSE-15', 'Suraksha Steel-Braided LPG Hose (1.5m)', 'other', 'Suraksha', 'Nos', '40092100', 220.00, 140.00, 18.00, 50, 0, 0, 10, NULL, NULL, 0, NULL),
        ('ACC-DIST-1L', 'Battery Distilled Water (5 Litre Can)', 'other', 'PowerPure', 'Can', '28539010', 120.00, 75.00, 18.00, 40, 0, 0, 10, NULL, NULL, 0, NULL)`
    );
  } else {
    await pool.query(`UPDATE products SET variety = 'Inverter Battery' WHERE category = 'battery' AND variety IS NULL AND capacity_ah IN ('150Ah', '200Ah')`);
    await pool.query(`UPDATE products SET variety = 'Automotive / Car' WHERE category = 'battery' AND variety IS NULL AND capacity_ah = '35Ah'`);
  }

  // Seed initial customers if empty
  const custRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM customers');
  if (custRes.rows[0].cnt === 0) {
    await pool.query(
      `INSERT INTO customers (name, phone, email, gstin, address, customer_type, credit_limit, current_balance, empty_19kg_held, empty_5kg_held)
       VALUES
        ('Spice Garden Restaurant', '9822011223', 'accounts@spicegarden.in', '27AABCS1234F1Z5', 'MG Road, Camp, Pune', 'commercial', 100000.00, 0.00, 4, 0),
        ('Metro Auto & Battery Works', '9823044556', 'metro@autoworks.in', '27AABCM5678G1Z2', 'Station Road, Pimpri', 'dealer', 150000.00, 0.00, 0, 0),
        ('Ramesh Tea & Snacks', '9765099887', NULL, NULL, 'Market Yard, Gate 2', 'retail', 15000.00, 0.00, 0, 2)`
    );
  }
}

module.exports = { initDatabase };
