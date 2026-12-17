const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { initDatabase } = require('./db/init');
const { pool } = require('./db/pool');
const { errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const customerRoutes = require('./routes/customers');
const productRoutes = require('./routes/products');
const invoiceRoutes = require('./routes/invoices');
const purchaseRoutes = require('./routes/purchases');
const returnRoutes = require('./routes/returns');
const deliveryRoutes = require('./routes/deliveries');
const reportRoutes = require('./routes/reports');
const backupRoutes = require('./routes/backup');

function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', async (req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
    } catch (err) {
      res.status(500).json({ status: 'error', database: 'disconnected', error: err.message });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/invoices', invoiceRoutes);
  app.use('/api/purchases', purchaseRoutes);
  app.use('/api/returns', returnRoutes);
  app.use('/api/deliveries', deliveryRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/backup', backupRoutes);

  // Serve built React frontend in production & Electron
  const clientDistPath = path.resolve(__dirname, '../client/dist');
  app.use(express.static(clientDistPath));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    const indexPath = path.join(clientDistPath, 'index.html');
    res.sendFile(indexPath, (err) => {
      if (err) {
        res.status(404).send('Frontend build not found. Run npm run build:client.');
      }
    });
  });

  app.use(errorHandler);
  return app;
}

async function startServer(portOverride) {
  await initDatabase();
  const app = createApp();
  const port = portOverride ?? Number(process.env.PORT || 5050);

  return new Promise((resolve) => {
    const server = app.listen(port, '127.0.0.1', () => {
      const address = server.address();
      console.log(`LPG & Battery Billing Server running on http://127.0.0.1:${address.port}`);
      resolve({ app, server, port: address.port });
    });
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
