// Error "esperado" de la aplicacion: trae el codigo HTTP y un codigo corto
class AppError extends Error {
  constructor(statusCode, code, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(message, details) { return new AppError(400, 'BAD_REQUEST', message, details); }
  static unauthorized(message = 'No autenticado') { return new AppError(401, 'UNAUTHORIZED', message); }
  static forbidden(message = 'No tiene permiso para esta acción') { return new AppError(403, 'FORBIDDEN', message); }
  static notFound(message = 'Recurso no encontrado') { return new AppError(404, 'NOT_FOUND', message); }
  static conflict(message, details) { return new AppError(409, 'CONFLICT', message, details); }
}

module.exports = AppError;