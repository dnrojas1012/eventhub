
const json = (example) => ({ content: { 'application/json': { example } } });
const body = (example) => ({ required: true, ...json(example) });
const err = (description) => ({ description, content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } });
const bearer = [{ bearerAuth: [] }];
const userExample = { id: '6750f0c2a1b2c3d4e5f60718', name: 'Ana Pérez', email: 'ana@correo.com', role: 'ATTENDEE', isActive: true, emailVerified: true, createdAt: '2026-12-07T15:00:00.000Z', updatedAt: '2026-12-07T15:00:00.000Z' };
const session = { 200: { description: 'Sesión iniciada. El refresh token llega en la cookie httpOnly eh_refresh.', ...json({ data: { user: userExample, accessToken: 'eyJhbGciOiJIUzI1NiIs...' } }) } };

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'EventHub API',
    version: '1.0.0',
    description: 'API REST de EventHub: plataforma de gestión de eventos y reservaciones (ISW-621, UTN).\n\n'
      + 'Para probar rutas protegidas: haga login, copie el accessToken y péguelo en el botón "Authorize".',
  },
  servers: [{ url: '/api' }],
  tags: [{ name: 'Sistema' }, { name: 'Autenticación' }, { name: 'Usuarios (ADMIN)' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'NOT_FOUND' },
              message: { type: 'string', example: 'Recurso no encontrado' },
              details: { type: 'array', items: { type: 'object' } },
            },
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Sistema'],
        summary: 'Estado de la API y de la conexión a MongoDB',
        responses: {
          200: { description: 'La API y la base de datos están funcionando', ...json({ data: { status: 'ok', database: 'up', uptimeSeconds: 12, timestamp: '2026-12-02T18:00:00.000Z' } }) },
          503: { description: 'La base de datos no responde' },
        },
      },
    },

    // ---------- Etapa 3: autenticación ----------
    '/auth/register': {
      post: {
        tags: ['Autenticación'],
        summary: 'Crear cuenta (rol ATTENDEE) y enviar correo de verificación',
        requestBody: body({ name: 'Ana Pérez', email: 'ana@correo.com', password: 'Clave1234' }),
        responses: {
          201: { description: 'Cuenta creada', ...json({ data: { user: { ...userExample, emailVerified: false } }, message: 'Cuenta creada. Revise su correo para verificarla.' }) },
          400: err('Datos inválidos (contraseña: 8+ caracteres con mayúscula, minúscula y número)'),
          409: err('Ya existe una cuenta con ese correo'),
          429: err('Demasiados intentos'),
        },
      },
    },
    '/auth/verify-email': {
      post: {
        tags: ['Autenticación'],
        summary: 'Verificar el correo con el token del enlace (vence en 1 h, un solo uso)',
        requestBody: body({ token: '64 caracteres hexadecimales del enlace' }),
        responses: { 200: { description: 'Correo verificado' }, 400: err('Token inválido, vencido o ya usado') },
      },
    },
    '/auth/resend-verification': {
      post: {
        tags: ['Autenticación'],
        summary: 'Reenviar el correo de verificación (responde igual exista o no el correo)',
        requestBody: body({ email: 'ana@correo.com' }),
        responses: { 200: { description: 'Solicitud recibida' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Autenticación'],
        summary: 'Iniciar sesión con correo y contraseña',
        requestBody: body({ email: 'ana@correo.com', password: 'Clave1234' }),
        responses: {
          ...session,
          401: err('Correo o contraseña incorrectos'),
          403: err('Correo sin verificar (EMAIL_NOT_VERIFIED) o cuenta desactivada'),
          423: err('Cuenta bloqueada 15 minutos tras 5 intentos fallidos (ACCOUNT_LOCKED)'),
        },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Autenticación'],
        summary: 'Renovar el access token usando la cookie eh_refresh (rota el refresh token)',
        responses: { ...session, 401: err('Sin sesión, sesión vencida o token reutilizado (se cierran todas las sesiones)') },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Autenticación'],
        summary: 'Cerrar sesión: revoca el refresh token y borra la cookie',
        responses: { 204: { description: 'Sesión cerrada' } },
      },
    },
    '/auth/forgot-password': {
      post: {
        tags: ['Autenticación'],
        summary: 'Solicitar enlace para restablecer contraseña (vence en 1 h)',
        requestBody: body({ email: 'ana@correo.com' }),
        responses: { 200: { description: 'Solicitud recibida (no revela si el correo existe)' } },
      },
    },
    '/auth/reset-password': {
      post: {
        tags: ['Autenticación'],
        summary: 'Cambiar la contraseña con el token del correo (un solo uso; cierra todas las sesiones)',
        requestBody: body({ token: '64 caracteres hexadecimales del enlace', password: 'Nueva1234' }),
        responses: { 200: { description: 'Contraseña actualizada' }, 400: err('Token inválido, vencido o ya usado') },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Autenticación'],
        summary: 'Datos del usuario autenticado',
        security: bearer,
        responses: { 200: { description: 'Usuario actual', ...json({ data: userExample }) }, 401: err('Sin token o token inválido') },
      },
    },
    '/auth/google': {
      get: {
        tags: ['Autenticación'],
        summary: 'Iniciar sesión con Google (redirige a Google; abrir en el navegador, no en Swagger)',
        responses: { 302: { description: 'Redirección a Google' }, 503: err('Google no está configurado') },
      },
    },
    '/auth/google/callback': {
      get: {
        tags: ['Autenticación'],
        summary: 'Google regresa aquí; crea la sesión y redirige al frontend',
        parameters: [
          { name: 'code', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'state', in: 'query', required: true, schema: { type: 'string' } },
        ],
        responses: { 302: { description: 'Redirección a FRONTEND_URL/auth/google-callback' }, 400: err('state inválido (protección CSRF)') },
      },
    },

    // ---------- Etapa 3: administración de usuarios ----------
    '/users': {
      get: {
        tags: ['Usuarios (ADMIN)'],
        summary: 'Listar usuarios con filtros y paginación',
        security: bearer,
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 100 } },
          { name: 'role', in: 'query', schema: { type: 'string', enum: ['ATTENDEE', 'ORGANIZER', 'ADMIN'] } },
          { name: 'search', in: 'query', description: 'Busca en nombre o correo', schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Lista paginada', ...json({ data: [userExample], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } }) },
          401: err('Sin token'),
          403: err('No es ADMIN'),
        },
      },
    },
    '/users/{id}/role': {
      patch: {
        tags: ['Usuarios (ADMIN)'],
        summary: 'Cambiar el rol de un usuario',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: body({ role: 'ORGANIZER' }),
        responses: { 200: { description: 'Rol actualizado' }, 400: err('Rol inválido o intenta cambiar su propio rol'), 403: err('No es ADMIN'), 404: err('Usuario no encontrado') },
      },
    },
    '/users/{id}/status': {
      patch: {
        tags: ['Usuarios (ADMIN)'],
        summary: 'Activar o desactivar una cuenta (desactivar cierra sus sesiones)',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: body({ isActive: false }),
        responses: { 200: { description: 'Estado actualizado' }, 400: err('Intenta desactivarse a sí mismo'), 403: err('No es ADMIN'), 404: err('Usuario no encontrado') },
      },
    },
  },
};