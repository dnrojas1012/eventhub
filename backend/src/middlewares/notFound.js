// Cualquier ruta que no exista termina aqui y se responde con el formato estandar
const AppError = require('../utils/AppError');

module.exports = (req, res, next) => next(AppError.notFound(`Ruta no encontrada: ${req.method} ${req.originalUrl}`));