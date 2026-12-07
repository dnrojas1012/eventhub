// Rate limiting: limita cuantas peticiones puede hacer una misma IP en un tiempo
const { rateLimit } = require('express-rate-limit');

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

// Limite estricto para login, registro y recuperacion de contraseña
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: tooMany,
});

module.exports = { apiLimiter, authLimiter };