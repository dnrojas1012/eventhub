// Construye la aplicacion
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const swaggerUi = require('swagger-ui-express');

const env = require('./config/env');
const requestLogger = require('./middlewares/requestLogger');
const { apiLimiter } = require('./middlewares/rateLimiters');
const notFound = require('./middlewares/notFound');
const errorHandler = require('./middlewares/errorHandler');
const routes = require('./routes');
const openapi = require('./docs/openapi');

const app = express();

// Detras del proxy del hosting (Render), para que el rate limit vea la IP real del cliente
app.set('trust proxy', 1);
app.disable('x-powered-by');

// 1. Helmet: agrega encabezados HTTP de seguridad
app.use(helmet());

// 2. CORS: solo el frontend autorizado puede llamar a la API desde el navegador
app.use(cors({
  origin(origin, callback) {
    // Sin "origin" = Postman
    if (!origin || env.CORS_ORIGINS.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
}));

// 3. Logging de cada peticion
app.use(requestLogger);

// 4. Lectura del cuerpo JSON y de las cookies
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// 5. Documentacion de la API
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'EventHub API' }));
app.get('/api/docs.json', (req, res) => res.json(openapi));

// 6. Rate limiting general y rutas de la API
app.use('/api', apiLimiter, routes);

// 7. Ruta no encontrada (404) y manejador central de errores
app.use(notFound);
app.use(errorHandler);

module.exports = app;