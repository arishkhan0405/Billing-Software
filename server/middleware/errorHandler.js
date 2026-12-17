const { ZodError } = require('zod');

function errorHandler(err, req, res, _next) {
  console.error(`[API Error] ${req.method} ${req.originalUrl}:`, err);

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.errors.map((e) => `${e.path.join('.')}: ${e.message}`),
    });
  }

  if (err.code === '23505') {
    return res.status(409).json({
      error: 'Duplicate record exists',
      detail: err.detail || err.message,
    });
  }

  if (err.code === '23503') {
    return res.status(400).json({
      error: 'Referenced record not found or cannot be deleted because it is in use',
      detail: err.detail || err.message,
    });
  }

  if (err.status) {
    return res.status(err.status).json({ error: err.message });
  }

  return res.status(500).json({
    error: err.message || 'Internal server error',
  });
}

module.exports = { errorHandler };
