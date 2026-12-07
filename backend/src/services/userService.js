// Administracion de usuarios
const AppError = require('../utils/AppError');
const userRepository = require('../repositories/userRepository');
const tokenService = require('./tokenService');
const { getPagination, paginated } = require('../utils/pagination');

async function listUsers(query) {
  const pg = getPagination(query);
  const { items, total } = await userRepository.list({ role: query.role, search: query.search, ...pg });
  return paginated(items, total, pg);
}

async function changeRole(adminId, userId, role) {
  if (adminId === userId) throw AppError.badRequest('No puede cambiar su propio rol');
  const user = await userRepository.updateById(userId, { role });
  if (!user) throw AppError.notFound('Usuario no encontrado');
  return user;
}

async function setActive(adminId, userId, isActive) {
  if (adminId === userId) throw AppError.badRequest('No puede desactivar su propia cuenta');
  const user = await userRepository.updateById(userId, { isActive });
  if (!user) throw AppError.notFound('Usuario no encontrado');
  if (!isActive) await tokenService.revokeAllSessions(userId); // lo saca de inmediato
  return user;
}

module.exports = { listUsers, changeRole, setActive };