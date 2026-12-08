// Rate limiting: limita cuántas peticiones puede hacer una misma IP en un tiempo.
// Protege contra abuso y fuerza bruta (probar contraseñas una y otra vez).
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const env = require('../config/env');

// IP real del cliente (Etapa 11). En Render el tráfico pasa por Cloudflare, que pone la IP del visitante
// en CF-Connecting-IP (y reemplaza cualquier valor que mande el cliente). Además, el frontend reenvía /api
// a esta API, así que hay un salto más y req.ip podría ser la IP de ese proxy: todos los usuarios
// compartirían el mismo límite. En local esos encabezados no existen y se usa req.ip.
// ipKeyGenerator agrupa las IPv6 por subred para que no se pueda saltar el límite cambiando de dirección.
const clientKey = (req) => ipKeyGenerator(req.get('cf-connecting-ip') || req.get('true-client-ip') || req.ip);

const tooMany = (req, res) => res.status(429).json({
  error: { code: 'TOO_MANY_REQUESTS', message: 'Demasiadas solicitudes. Intente de nuevo más tarde.' },
});

// Límite general para toda la API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: tooMany,
  keyGenerator: clientKey,
});

// Límite estricto para login, registro y recuperación de contraseña.
// En las pruebas automáticas se desactiva (hacen muchos logins seguidos desde la misma IP).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: tooMany,
  keyGenerator: clientKey,
  skip: () => env.isTest,
});

module.exports = { apiLimiter, authLimiter };