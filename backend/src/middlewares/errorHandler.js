// Todos los errores de la app llegan aqui
const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const env = require('../config/env');

function errorHandler(err, req, res, next) {
  let error = err;

  // Convierte errores conocidos de librerias a errores de la app
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    error = AppError.badRequest('Datos inválidos', details);
  } else if (err instanceof mongoose.Error.CastError) {
    error = AppError.badRequest(`Valor inválido para ${err.path}`);
  } else if (err?.code === 11000) {
    // indice unico violado
    error = AppError.conflict('El recurso ya existe', { fields: Object.keys(err.keyValue || {}) });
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