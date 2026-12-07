// Rate limiting
const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');

const tooMany = (req, res) => res.status(429).json({
  error: { code: 'TOO_MANY_REQUESTS', message: 'Demasiadas solicitudes. Intente de nuevo más tarde.' },
});

// Limite general para toda la API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: tooMany,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: tooMany,
  skip: () => env.isTest,
});

module.exports = { apiLimiter, authLimiter };