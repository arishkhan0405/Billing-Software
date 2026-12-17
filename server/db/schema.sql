-- LPG Gas Cylinder & Battery Billing Management System Schema

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  username VARCHAR(60) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'staff')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS business_settings (
  id SERIAL PRIMARY KEY,
  company_name VARCHAR(160) NOT NULL DEFAULT 'BlueFlame LPG & Power Solutions',
  tagline VARCHAR(200) DEFAULT 'Authorized LPG Gas & Battery Distributor',
  gstin VARCHAR(30) DEFAULT '27AABCU9603R1ZM',
  phone VARCHAR(30) DEFAULT '+91 98765 43210',
  email VARCHAR(120) DEFAULT 'billing@blueflamepower.in',
  address TEXT DEFAULT 'Plot 42, Industrial Estate, Main Road, Pune - 411001',
  state_name VARCHAR(60) DEFAULT 'Maharashtra',
  invoice_prefix VARCHAR(20) DEFAULT 'INV',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(120),
  gstin VARCHAR(30),
  address TEXT,
  customer_type VARCHAR(30) NOT NULL DEFAULT 'retail' CHECK (customer_type IN ('retail', 'commercial', 'dealer')),
  credit_limit NUMERIC(12, 2) NOT NULL DEFAULT 50000.00,
  current_balance NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  empty_19kg_held INTEGER NOT NULL DEFAULT 0,
  empty_5kg_held INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  sku VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(30) NOT NULL CHECK (category IN ('gas_19kg', 'gas_5kg', 'battery', 'other')),
  brand VARCHAR(80),
  unit VARCHAR(30) NOT NULL DEFAULT 'Nos',
  hsn_code VARCHAR(20) DEFAULT '27111900',
  sale_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  purchase_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
  stock_qty INTEGER NOT NULL DEFAULT 0,
  empty_qty INTEGER NOT NULL DEFAULT 0,
  defective_qty INTEGER NOT NULL DEFAULT 0,
  min_stock_alert INTEGER NOT NULL DEFAULT 5,
  capacity_ah VARCHAR(30),
  variety VARCHAR(60),
  cylinder_number VARCHAR(80),
  received_date DATE,
  warranty_months INTEGER DEFAULT 0,
  voltage VARCHAR(20),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invoices (
  id SERIAL PRIMARY KEY,
  invoice_number VARCHAR(50) UNIQUE NOT NULL,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  customer_name VARCHAR(150) NOT NULL,
  customer_phone VARCHAR(30),
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  gst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  cgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  sgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  balance_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  payment_method VARCHAR(20) NOT NULL CHECK (payment_method IN ('cash', 'upi', 'credit', 'partial')),
  payment_status VARCHAR(20) NOT NULL CHECK (payment_status IN ('paid', 'partial', 'unpaid')),
  upi_reference VARCHAR(100),
  notes TEXT,
  delivery_required BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invoice_items (
  id SERIAL PRIMARY KEY,
  invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(160) NOT NULL,
  category VARCHAR(30) NOT NULL,
  hsn_code VARCHAR(20),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  empty_returned_qty INTEGER NOT NULL DEFAULT 0,
  unit_price NUMERIC(12, 2) NOT NULL,
  gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  gst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  line_total NUMERIC(12, 2) NOT NULL,
  serial_number VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  invoice_id INTEGER REFERENCES invoices(id) ON DELETE SET NULL,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  payment_method VARCHAR(20) NOT NULL CHECK (payment_method IN ('cash', 'upi', 'bank')),
  reference_no VARCHAR(100),
  notes TEXT,
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  entry_type VARCHAR(30) NOT NULL CHECK (entry_type IN ('invoice', 'payment', 'return', 'adjustment')),
  reference_id INTEGER,
  reference_number VARCHAR(60),
  debit_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  credit_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  balance_after NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchases (
  id SERIAL PRIMARY KEY,
  purchase_number VARCHAR(50) UNIQUE NOT NULL,
  supplier_name VARCHAR(150) NOT NULL,
  supplier_phone VARCHAR(30),
  supplier_gstin VARCHAR(30),
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  gst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  payment_status VARCHAR(20) NOT NULL DEFAULT 'paid',
  notes TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_items (
  id SERIAL PRIMARY KEY,
  purchase_id INTEGER NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(160) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  empty_sent_qty INTEGER NOT NULL DEFAULT 0,
  unit_cost NUMERIC(12, 2) NOT NULL,
  gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  line_total NUMERIC(12, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS sales_returns (
  id SERIAL PRIMARY KEY,
  return_number VARCHAR(50) UNIQUE NOT NULL,
  invoice_id INTEGER REFERENCES invoices(id) ON DELETE SET NULL,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(160) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  refund_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  refund_mode VARCHAR(30) NOT NULL DEFAULT 'credit_adjust' CHECK (refund_mode IN ('cash', 'upi', 'credit_adjust')),
  reason TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS deliveries (
  id SERIAL PRIMARY KEY,
  invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  customer_name VARCHAR(150) NOT NULL,
  customer_phone VARCHAR(30),
  delivery_address TEXT,
  driver_name VARCHAR(100),
  driver_phone VARCHAR(30),
  vehicle_number VARCHAR(40),
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'out_for_delivery', 'delivered', 'cancelled')),
  empty_collected INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  dispatched_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS backup_logs (
  id SERIAL PRIMARY KEY,
  backup_type VARCHAR(30) NOT NULL DEFAULT 'json_snapshot',
  file_name VARCHAR(200) NOT NULL,
  record_count INTEGER NOT NULL DEFAULT 0,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stock_in_logs (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity_in INTEGER NOT NULL CHECK (quantity_in > 0),
  empty_sent INTEGER NOT NULL DEFAULT 0,
  supplier_name VARCHAR(150),
  notes TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_created_at ON invoices(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_customer_id ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_ledger_customer_id ON ledger_entries(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_deliveries_status ON deliveries(status);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
