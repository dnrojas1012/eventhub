// Igual que authenticate, pero NO exige sesion
const tokenService = require('../services/tokenService');
const userRepository = require('../repositories/userRepository');

async function optionalAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme === 'Bearer' && token) {
    try {
      const payload = tokenService.verifyAccessToken(token);
      const user = await userRepository.findById(payload.sub);
      if (user && user.isActive) req.user = user;
    } catch {
      // token inválido o vencido: se trata como visitante
    }
  }
  next();
}

module.exports = optionalAuth;