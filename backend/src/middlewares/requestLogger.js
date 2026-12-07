// Logging middleware: registra cada peticion (metodo, ruta, estado y tiempo)
const morgan = require('morgan');
const env = require('../config/env');

const requestLogger = env.NODE_ENV === 'test'
  ? (req, res, next) => next()
  : morgan(env.isProduction ? 'combined' : 'dev');

module.exports = requestLogger;