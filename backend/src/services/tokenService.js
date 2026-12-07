// Emite y valida los tokens de sesion
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { randomToken, sha256 } = require('../utils/crypto');
const refreshTokenRepository = require('../repositories/refreshTokenRepository');

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES,
    issuer: 'eventhub-api',
  });
}

function verifyAccessToken(token) {
  try {
    return jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: 'eventhub-api' });
  } catch {
    throw AppError.unauthorized('Token inválido o expirado');
  }
}

async function createRefreshToken(userId, userAgent) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
  await refreshTokenRepository.create({ user: userId, tokenHash: sha256(token), expiresAt, userAgent });
  return { token, expiresAt };
}

async function rotateRefreshToken(token, userAgent) {
  if (!token) throw AppError.unauthorized('No hay sesión activa');
  const stored = await refreshTokenRepository.findByHash(sha256(token));
  if (!stored || stored.expiresAt <= new Date()) throw AppError.unauthorized('Sesión expirada');
  if (stored.revokedAt) {
    await refreshTokenRepository.revokeAllForUser(stored.user);
    throw AppError.unauthorized('Sesión inválida. Inicie sesión de nuevo.');
  }
  const revoked = await refreshTokenRepository.revokeIfActive(stored._id);
  if (!revoked) throw AppError.unauthorized('Sesión inválida. Inicie sesión de nuevo.');
  const fresh = await createRefreshToken(stored.user, userAgent);
  return { userId: stored.user.toString(), ...fresh };
}

const revokeRefreshToken = (token) => (token ? refreshTokenRepository.revokeByHash(sha256(token)) : null);
const revokeAllSessions = (userId) => refreshTokenRepository.revokeAllForUser(userId);

module.exports = { signAccessToken, verifyAccessToken, createRefreshToken, rotateRefreshToken, revokeRefreshToken, revokeAllSessions };