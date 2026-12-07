// Error handling middleware CENTRALIZADO
const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const env = require('../config/env');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let error = err;

  // Convierte errores conocidos de librerías a errores de la app
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    error = AppError.badRequest('Datos inválidos', details);
  } else if (err instanceof mongoose.Error.CastError) {
    error = AppError.badRequest(`Valor inválido para ${err.path}`);
  } else if (err?.code === 11000) {
    // Índice único violado (ej. correo ya registrado)
    error = AppError.conflict('El recurso ya existe', { fields: Object.keys(err.keyValue || {}) });
  } else if (err?.name === 'MulterError') {
    // Errores de la subida de archivos (multer): archivo muy grande, campo equivocado, etc.
    error = err.code === 'LIMIT_FILE_SIZE'
      ? new AppError(400, 'FILE_TOO_LARGE', 'La imagen supera el tamaño máximo de 2 MB')
      : AppError.badRequest(`Error en el archivo: ${err.message}`);
  } else if (err?.type === 'entity.parse.failed') {
    error = AppError.badRequest('El cuerpo de la solicitud no es JSON válido');
  }

  if (!(error instanceof AppError)) {
    // Error inesperado: se registra completo en el servidor, pero al cliente solo un mensaje genérico
    console.error(err);
    error = new AppError(500, 'INTERNAL_ERROR', 'Ocurrió un error inesperado');
    if (!env.isProduction) error.debug = { message: err.message, stack: err.stack };
  }

  const body = { error: { code: error.code, message: error.message } };
  if (error.details) body.error.details = error.details;
  if (error.debug) body.error.debug = error.debug;
  res.status(error.statusCode).json(body);
}

module.exports = errorHandler;