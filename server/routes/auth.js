const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const db = require('../db/pool');
const { authenticate, requireRole, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = loginSchema.parse(req.body);
    const result = await db.query(
      'SELECT id, name, username, password_hash, role, active FROM users WHERE username = $1',
      [username]
    );
    const user = result.rows[0];
    if (!user || !user.active) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const token = jwt.sign(
      { id: user.id, name: user.name, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    return res.json({
      token,
      user: { id: user.id, name: user.name, username: user.username, role: user.role },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT id, name, username, role, active, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'User not found' });
    return res.json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT id, name, username, role, active, created_at FROM users ORDER BY id ASC'
    );
    return res.json({ users: result.rows });
  } catch (err) {
    return next(err);
  }
});

const createUserSchema = z.object({
  name: z.string().trim().min(2),
  username: z.string().trim().min(3),
  password: z.string().min(4),
  role: z.enum(['admin', 'staff']),
});

router.post('/users', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const data = createUserSchema.parse(req.body);
    const hash = await bcrypt.hash(data.password, 10);
    const result = await db.query(
      `INSERT INTO users (name, username, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, username, role, active, created_at`,
      [data.name, data.username, hash, data.role]
    );
    return res.status(201).json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id/toggle', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (id === req.user.id) {
      return res.status(400).json({ error: 'You cannot deactivate your own account' });
    }
    const result = await db.query(
      'UPDATE users SET active = NOT active WHERE id = $1 RETURNING id, name, username, role, active',
      [id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'User not found' });
    return res.json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get('/settings', authenticate, async (req, res, next) => {
  try {
    const result = await db.query('SELECT * FROM business_settings ORDER BY id ASC LIMIT 1');
    return res.json({ settings: result.rows[0] || null });
  } catch (err) {
    return next(err);
  }
});

router.put('/settings', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const schema = z.object({
      company_name: z.string().trim().min(2),
      tagline: z.string().trim().optional().default(''),
      gstin: z.string().trim().optional().default(''),
      phone: z.string().trim().optional().default(''),
      email: z.string().trim().optional().default(''),
      address: z.string().trim().optional().default(''),
      state_name: z.string().trim().optional().default(''),
      invoice_prefix: z.string().trim().min(1).max(10).default('INV'),
    });
    const d = schema.parse(req.body);
    const result = await db.query(
      `UPDATE business_settings
       SET company_name=$1, tagline=$2, gstin=$3, phone=$4, email=$5, address=$6, state_name=$7, invoice_prefix=$8, updated_at=NOW()
       WHERE id = (SELECT id FROM business_settings ORDER BY id ASC LIMIT 1)
       RETURNING *`,
      [d.company_name, d.tagline, d.gstin, d.phone, d.email, d.address, d.state_name, d.invoice_prefix]
    );
    return res.json({ settings: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
