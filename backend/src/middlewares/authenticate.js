// Authentication middleware
const AppError = require('../utils/AppError');
const tokenService = require('../services/tokenService');
const userRepository = require('../repositories/userRepository');

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw AppError.unauthorized('Debe iniciar sesión');
  const payload = tokenService.verifyAccessToken(token);
  const user = await userRepository.findById(payload.sub);
  if (!user || !user.isActive) throw AppError.unauthorized('Sesión inválida');
  req.user = user;
  next();
}

module.exports = authenticate;