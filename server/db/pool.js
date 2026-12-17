const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const connectionString =
  process.env.DATABASE_URL || 'postgresql://apple@127.0.0.1:5432/lpg_battery_billing';

const isRemote =
  connectionString.includes('supabase.co') ||
  connectionString.includes('supabase.com') ||
  process.env.DB_SSL === 'true';

const pool = new Pool({
  connectionString,
  ssl: isRemote ? { rejectUnauthorized: false } : false,
  max: 15,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
  getClient: () => pool.connect(),
};
