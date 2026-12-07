// Documentación OpenAPI 3 de la API. Se muestra con Swagger UI en /api/docs.
// Cada etapa agrega aquí sus endpoints.
const json = (example) => ({ content: { 'application/json': { example } } });
const body = (example) => ({ required: true, ...json(example) });
// Respuesta de error con su propio ejemplo (código corto + mensaje)
const err = (description, code) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' }, example: { error: { code, message: description } } } },
});
const bearer = [{ bearerAuth: [] }];
const categoryExample = { id: '6750f0c2a1b2c3d4e5f60720', name: 'Música', description: 'Conciertos y festivales', isActive: true };
const eventExample = {
  id: '6750f0c2a1b2c3d4e5f60730',
  title: 'Concierto de fin de año',
  description: 'Concierto al aire libre con bandas locales.',
  category: { id: categoryExample.id, name: 'Música' },
  organizer: { id: '6750f0c2a1b2c3d4e5f60718', name: 'Ana Pérez' },
  location: { venue: 'Parque Central', address: 'Frente a la iglesia', city: 'Ciudad Quesada' },
  startDate: '2026-12-20T01:00:00.000Z',
  endDate: '2026-12-20T04:00:00.000Z',
  capacity: 50,
  availableSpots: 50,
  price: 0,
  status: 'DRAFT',
  isFinished: false,
  imageUrl: 'https://eventhub-files-dev-....s3.us-east-2.amazonaws.com/events/.../a1b2.png?X-Amz-Signature=...',
};
const idPath = [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }];
const q = (name, description, schema = { type: 'string' }) => ({ name, in: 'query', description, schema });
const eventFilters = [
  q('page', 'Página (desde 1)', { type: 'integer', default: 1 }),
  q('limit', 'Resultados por página (máx. 100)', { type: 'integer', default: 10 }),
  q('search', 'Texto en título, descripción, lugar o ciudad'),
  q('category', 'Id de la categoría'),
  q('city', 'Ciudad (parcial, sin distinguir mayúsculas)'),
  q('from', 'Inicio desde (ISO 8601, ej. 2026-12-01T00:00:00-06:00)'),
  q('to', 'Inicio hasta (ISO 8601)'),
  q('free', 'Solo gratuitos', { type: 'string', enum: ['true', 'false'] }),
  q('maxPrice', 'Precio máximo', { type: 'number' }),
  q('sort', 'Orden', { type: 'string', enum: ['date', '-date', 'price', '-price', 'newest'], default: 'date' }),
];
const eventBody = body({
  title: 'Concierto de fin de año',
  description: 'Concierto al aire libre con bandas locales.',
  category: 'PEGUE_AQUI_EL_ID_DE_UNA_CATEGORIA',
  location: { venue: 'Parque Central', address: 'Frente a la iglesia', city: 'Ciudad Quesada' },
  startDate: '2026-12-19T19:00:00-06:00',
  endDate: '2026-12-19T22:00:00-06:00',
  capacity: 50,
  price: 0,
});
const eventOk = (description) => ({ description, ...json({ data: eventExample }) });
const forbiddenOwner = err('No es el organizador del evento ni ADMIN', 'FORBIDDEN');

const reservationExample = {
  id: '6750f0c2a1b2c3d4e5f60740',
  status: 'CONFIRMED',
  event: { id: '6750f0c2a1b2c3d4e5f60730', title: 'Concierto de fin de año', startDate: '2026-12-20T01:00:00.000Z', location: { venue: 'Parque Central', city: 'Ciudad Quesada' }, status: 'PUBLISHED' },
  user: { id: '6750f0c2a1b2c3d4e5f60718', name: 'Ana Pérez', email: 'ana@correo.com' },
  createdAt: '2026-12-07T15:00:00.000Z',
};
const reservationFilters = [
  q('page', 'Página', { type: 'integer', default: 1 }),
  q('limit', 'Resultados por página', { type: 'integer', default: 10 }),
  q('status', 'Estado', { type: 'string', enum: ['CONFIRMED', 'CANCELLED'] }),
];

const ticketExample = {
  id: '6750f0c2a1b2c3d4e5f60750',
  code: 'EH-7K3Q9XPA',
  status: 'VALID',
  reservation: '6750f0c2a1b2c3d4e5f60740',
  event: { id: '6750f0c2a1b2c3d4e5f60730', title: 'Concierto de fin de año', startDate: '2026-12-20T01:00:00.000Z', location: { venue: 'Parque Central', city: 'Ciudad Quesada' } },
  user: { id: '6750f0c2a1b2c3d4e5f60718', name: 'Ana Pérez', email: 'ana@correo.com' },
  createdAt: '2026-12-07T15:00:00.000Z',
};

const reviewExample = { id: '6750f0c2a1b2c3d4e5f60760', event: '6750f0c2a1b2c3d4e5f60730', user: { id: '6750f0c2a1b2c3d4e5f60718', name: 'Ana Pérez' }, rating: 5, comment: '¡Excelente organización!', status: 'VISIBLE', createdAt: '2026-12-21T15:00:00.000Z' };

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
  tags: [{ name: 'Sistema' }, { name: 'Autenticación' }, { name: 'Usuarios (ADMIN)' }, { name: 'Categorías' }, { name: 'Eventos' }, { name: 'Reservaciones' }, { name: 'Entradas' }, { name: 'Reseñas' }, { name: 'Dashboards' }, { name: 'Reportes' }],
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
          400: err('Datos inválidos (contraseña: 8+ caracteres con mayúscula, minúscula y número)', 'BAD_REQUEST'),
          409: err('Ya existe una cuenta con ese correo', 'CONFLICT'),
          429: err('Demasiados intentos', 'TOO_MANY_REQUESTS'),
        },
      },
    },
    '/auth/verify-email': {
      post: {
        tags: ['Autenticación'],
        summary: 'Verificar el correo con el token del enlace (vence en 1 h, un solo uso)',
        requestBody: body({ token: '64 caracteres hexadecimales del enlace' }),
        responses: { 200: { description: 'Correo verificado' }, 400: err('Token inválido, vencido o ya usado', 'BAD_REQUEST') },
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
          401: err('Correo o contraseña incorrectos', 'UNAUTHORIZED'),
          403: err('Correo sin verificar (EMAIL_NOT_VERIFIED) o cuenta desactivada', 'EMAIL_NOT_VERIFIED'),
          423: err('Cuenta bloqueada 15 minutos tras 5 intentos fallidos (ACCOUNT_LOCKED)', 'ACCOUNT_LOCKED'),
        },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Autenticación'],
        summary: 'Renovar el access token usando la cookie eh_refresh (rota el refresh token)',
        responses: { ...session, 401: err('Sin sesión, sesión vencida o token reutilizado (se cierran todas las sesiones)', 'UNAUTHORIZED') },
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
        responses: { 200: { description: 'Contraseña actualizada' }, 400: err('Token inválido, vencido o ya usado', 'BAD_REQUEST') },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Autenticación'],
        summary: 'Datos del usuario autenticado',
        security: bearer,
        responses: { 200: { description: 'Usuario actual', ...json({ data: userExample }) }, 401: err('Sin token o token inválido', 'UNAUTHORIZED') },
      },
    },
    '/auth/google': {
      get: {
        tags: ['Autenticación'],
        summary: 'Iniciar sesión con Google (redirige a Google; abrir en el navegador, no en Swagger)',
        responses: { 302: { description: 'Redirección a Google' }, 503: err('Google no está configurado', 'GOOGLE_NOT_CONFIGURED') },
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
        responses: { 302: { description: 'Redirección a FRONTEND_URL/auth/google-callback' }, 400: err('state inválido (protección CSRF)', 'BAD_REQUEST') },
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
          401: err('Sin token', 'UNAUTHORIZED'),
          403: err('No es ADMIN', 'FORBIDDEN'),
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
        responses: { 200: { description: 'Rol actualizado' }, 400: err('Rol inválido o intenta cambiar su propio rol', 'BAD_REQUEST'), 403: err('No es ADMIN', 'FORBIDDEN'), 404: err('Usuario no encontrado', 'NOT_FOUND') },
      },
    },
    '/users/{id}/status': {
      patch: {
        tags: ['Usuarios (ADMIN)'],
        summary: 'Activar o desactivar una cuenta (desactivar cierra sus sesiones)',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: body({ isActive: false }),
        responses: { 200: { description: 'Estado actualizado' }, 400: err('Intenta desactivarse a sí mismo', 'BAD_REQUEST'), 403: err('No es ADMIN', 'FORBIDDEN'), 404: err('Usuario no encontrado', 'NOT_FOUND') },
      },
    },

    // ---------- Etapa 4: categorías ----------
    '/categories': {
      get: {
        tags: ['Categorías'],
        summary: 'Listar categorías activas (público). El ADMIN puede pedir también las inactivas.',
        parameters: [q('includeInactive', 'Solo para ADMIN', { type: 'string', enum: ['true', 'false'] })],
        responses: { 200: { description: 'Lista de categorías', ...json({ data: [categoryExample] }) } },
      },
      post: {
        tags: ['Categorías'],
        summary: 'Crear categoría (ADMIN)',
        security: bearer,
        requestBody: body({ name: 'Música', description: 'Conciertos y festivales' }),
        responses: {
          201: { description: 'Categoría creada', ...json({ data: categoryExample }) },
          403: err('No es ADMIN', 'FORBIDDEN'),
          409: err('Ya existe una categoría con ese nombre (sin importar mayúsculas ni tildes)', 'CONFLICT'),
        },
      },
    },
    '/categories/{id}': {
      patch: {
        tags: ['Categorías'],
        summary: 'Editar o desactivar una categoría (ADMIN)',
        security: bearer,
        parameters: idPath,
        requestBody: body({ isActive: false }),
        responses: { 200: { description: 'Categoría actualizada' }, 404: err('Categoría no encontrada', 'NOT_FOUND') },
      },
      delete: {
        tags: ['Categorías'],
        summary: 'Borrar una categoría sin eventos (ADMIN)',
        security: bearer,
        parameters: idPath,
        responses: { 204: { description: 'Borrada' }, 409: err('La categoría tiene eventos: desactívela en lugar de borrarla', 'CONFLICT') },
      },
    },

    // ---------- Etapa 4: eventos ----------
    '/events': {
      get: {
        tags: ['Eventos'],
        summary: 'Catálogo público: eventos publicados y próximos, con búsqueda, filtros y paginación',
        parameters: [...eventFilters, q('includePast', 'Incluir los que ya terminaron', { type: 'string', enum: ['true', 'false'] })],
        responses: { 200: { description: 'Lista paginada', ...json({ data: [{ ...eventExample, status: 'PUBLISHED' }], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } }) } },
      },
      post: {
        tags: ['Eventos'],
        summary: 'Crear evento (ORGANIZER o ADMIN). Queda en borrador (DRAFT).',
        security: bearer,
        requestBody: eventBody,
        responses: {
          201: eventOk('Evento creado en borrador'),
          400: err('Datos inválidos, fecha pasada, fin antes del inicio o categoría inactiva', 'BAD_REQUEST'),
          403: err('Un ATTENDEE no puede crear eventos', 'FORBIDDEN'),
        },
      },
    },
    '/events/manage': {
      get: {
        tags: ['Eventos'],
        summary: 'Panel de gestión: el ORGANIZER ve sus eventos (todos los estados); el ADMIN ve todos',
        security: bearer,
        parameters: [...eventFilters, q('status', 'Estado', { type: 'string', enum: ['DRAFT', 'PUBLISHED', 'CANCELLED'] }), q('organizer', 'Id del organizador (solo ADMIN)')],
        responses: { 200: { description: 'Lista paginada' }, 403: err('Un ATTENDEE no tiene panel de gestión', 'FORBIDDEN') },
      },
    },
    '/events/{id}': {
      get: {
        tags: ['Eventos'],
        summary: 'Detalle de un evento. Un borrador solo lo ve su organizador o un ADMIN.',
        parameters: idPath,
        responses: { 200: eventOk('Detalle del evento'), 404: err('No existe o es un borrador ajeno', 'NOT_FOUND') },
      },
      patch: {
        tags: ['Eventos'],
        summary: 'Editar un evento propio (o cualquiera si es ADMIN). Se puede enviar solo lo que cambia.',
        security: bearer,
        parameters: idPath,
        requestBody: body({ title: 'Concierto navideño', capacity: 80, location: { city: 'Florencia' } }),
        responses: {
          200: eventOk('Evento actualizado'),
          403: forbiddenOwner,
          409: err('Evento cancelado o finalizado, o capacidad menor que lo ya reservado', 'CONFLICT'),
        },
      },
    },
    '/events/{id}/image': {
      put: {
        tags: ['Eventos'],
        summary: 'Subir o reemplazar la imagen (JPG, PNG o WebP, máx. 2 MB). Se guarda en S3 privado.',
        security: bearer,
        parameters: idPath,
        requestBody: {
          required: true,
          content: { 'multipart/form-data': { schema: { type: 'object', required: ['image'], properties: { image: { type: 'string', format: 'binary' } } } } },
        },
        responses: {
          200: eventOk('Imagen guardada; imageUrl es una URL firmada que vence'),
          400: err('No es una imagen válida o supera 2 MB', 'INVALID_FILE_TYPE'),
          403: forbiddenOwner,
          503: err('S3 no está configurado', 'STORAGE_NOT_CONFIGURED'),
        },
      },
    },
    '/events/{id}/publish': {
      post: {
        tags: ['Eventos'],
        summary: 'Publicar un borrador (debe tener imagen y fecha futura)',
        security: bearer,
        parameters: idPath,
        responses: { 200: eventOk('Evento publicado'), 400: err('Falta la imagen', 'BAD_REQUEST'), 403: forbiddenOwner, 409: err('No está en borrador o su fecha ya pasó', 'CONFLICT') },
      },
    },
    '/events/{id}/cancel': {
      post: {
        tags: ['Eventos'],
        summary: 'Cancelar un evento (con motivo)',
        security: bearer,
        parameters: idPath,
        requestBody: body({ reason: 'Pronóstico de tormenta' }),
        responses: { 200: eventOk('Evento cancelado'), 403: forbiddenOwner, 409: err('Ya estaba cancelado o ya finalizó', 'CONFLICT') },
      },
    },

    // ---------- Etapa 5: reservaciones ----------
    '/events/{id}/reservations': {
      get: {
        tags: ['Reservaciones'],
        summary: 'Quiénes reservaron un evento (organizador del evento o ADMIN)',
        security: bearer,
        parameters: [...idPath, ...reservationFilters],
        responses: { 200: { description: 'Lista paginada', ...json({ data: [reservationExample], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } }) }, 403: forbiddenOwner },
      },
    },
    '/reservations': {
      get: {
        tags: ['Reservaciones'],
        summary: 'Todas las reservaciones del sistema (ADMIN, RF-09)',
        security: bearer,
        parameters: [...reservationFilters, q('event', 'Id del evento')],
        responses: { 200: { description: 'Lista paginada' }, 403: err('No es ADMIN', 'FORBIDDEN') },
      },
      post: {
        tags: ['Reservaciones'],
        summary: 'Reservar 1 espacio (ATTENDEE). Transacción + resta atómica: sin sobreventa.',
        security: bearer,
        requestBody: body({ eventId: 'PEGUE_AQUI_EL_ID_DEL_EVENTO' }),
        responses: {
          201: { description: 'Reservación confirmada (se envía correo)', ...json({ data: reservationExample }) },
          403: err('Solo un ATTENDEE puede reservar', 'FORBIDDEN'),
          404: err('El evento no existe o no está publicado', 'NOT_FOUND'),
          409: err('Sin espacios (SOLD_OUT), ya tiene una reservación (ALREADY_RESERVED), evento cancelado o finalizado', 'SOLD_OUT'),
        },
      },
    },
    '/reservations/me': {
      get: {
        tags: ['Reservaciones'],
        summary: 'Mi historial de reservaciones (más reciente primero)',
        security: bearer,
        parameters: reservationFilters,
        responses: { 200: { description: 'Lista paginada', ...json({ data: [reservationExample], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } }) } },
      },
    },
    '/reservations/{id}': {
      get: {
        tags: ['Reservaciones'],
        summary: 'Detalle (dueño, organizador del evento o ADMIN)',
        security: bearer,
        parameters: idPath,
        responses: { 200: { description: 'Reservación', ...json({ data: reservationExample }) }, 404: err('No existe o no es suya', 'NOT_FOUND') },
      },
    },
    '/reservations/{id}/cancel': {
      post: {
        tags: ['Reservaciones'],
        summary: 'Cancelar mi reservación (hasta 24 h antes del inicio). Devuelve el espacio.',
        security: bearer,
        parameters: idPath,
        requestBody: { required: false, ...json({ reason: 'No puedo asistir' }) },
        responses: {
          200: { description: 'Cancelada (se envía correo)' },
          404: err('No existe o no es suya', 'NOT_FOUND'),
          409: err('Faltan menos de 24 horas o ya estaba cancelada', 'CANCELLATION_WINDOW_CLOSED'),
        },
      },
    },

    // ---------- Etapa 6: entradas con QR ----------
    '/tickets/me': {
      get: {
        tags: ['Entradas'],
        summary: 'Mis entradas',
        security: bearer,
        parameters: [q('page', 'Página', { type: 'integer' }), q('limit', 'Por página', { type: 'integer' }), q('status', 'Estado', { type: 'string', enum: ['VALID', 'USED', 'CANCELLED'] })],
        responses: { 200: { description: 'Lista paginada', ...json({ data: [ticketExample], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } }) } },
      },
    },
    '/tickets/{id}': {
      get: {
        tags: ['Entradas'],
        summary: 'Detalle de una entrada. Si es suya y está VALID, incluye el QR (qrImage es una imagen PNG en data URL).',
        security: bearer,
        parameters: idPath,
        responses: {
          200: { description: 'Entrada', ...json({ data: { ...ticketExample, qrPayload: 'EH1.6750f0c2a1b2c3d4e5f60750.Q3WksUR2...', qrImage: 'data:image/png;base64,iVBORw0KGgo...' } }) },
          404: err('No existe o no es suya', 'NOT_FOUND'),
        },
      },
    },
    '/tickets/validate': {
      post: {
        tags: ['Entradas'],
        summary: 'Validar una entrada en el acceso al evento (organizador del evento o ADMIN). La marca como USADA.',
        security: bearer,
        requestBody: body({ qr: 'EH1.6750f0c2a1b2c3d4e5f60750.Q3WksUR2...' }),
        responses: {
          200: { description: 'Entrada válida: acceso permitido', ...json({ data: { ...ticketExample, status: 'USED', usedAt: '2026-12-20T01:05:00.000Z' }, message: 'Entrada válida. Acceso permitido.' }) },
          400: err('QR alterado o inventado', 'INVALID_QR'),
          403: err('No es el organizador de ese evento', 'FORBIDDEN'),
          409: err('Ya fue utilizada (TICKET_ALREADY_USED), entrada cancelada o evento cancelado', 'TICKET_ALREADY_USED'),
        },
      },
    },

    // ---------- Etapa 7: comentarios y calificaciones ----------
    '/events/{id}/reviews': {
      get: {
        tags: ['Reseñas'],
        summary: 'Reseñas visibles de un evento + promedio (público). El ADMIN puede pedir las ocultas.',
        parameters: [...idPath, q('page', 'Página', { type: 'integer' }), q('limit', 'Por página', { type: 'integer' }), q('includeHidden', 'Solo ADMIN', { type: 'string', enum: ['true', 'false'] })],
        responses: { 200: { description: 'Lista paginada con resumen', ...json({ data: [reviewExample], meta: { page: 1, limit: 10, total: 1, totalPages: 1 }, summary: { average: 4.5, count: 2 } }) } },
      },
      post: {
        tags: ['Reseñas'],
        summary: 'Calificar (1 a 5) y comentar. Solo un ATTENDEE que ASISTIÓ (entrada validada). Una por evento.',
        security: bearer,
        parameters: idPath,
        requestBody: body({ rating: 5, comment: '¡Excelente organización!' }),
        responses: {
          201: { description: 'Reseña creada; incluye el nuevo promedio', ...json({ data: { review: reviewExample, summary: { average: 5, count: 1 } } }) },
          403: err('No asistió al evento (su entrada no fue validada)', 'NOT_ATTENDED'),
          409: err('Ya calificó este evento', 'ALREADY_REVIEWED'),
        },
      },
    },
    '/reviews/{id}': {
      patch: {
        tags: ['Reseñas'],
        summary: 'Editar mi reseña',
        security: bearer,
        parameters: idPath,
        requestBody: body({ rating: 4, comment: 'Lo pensé mejor' }),
        responses: { 200: { description: 'Actualizada' }, 404: err('No existe o no es suya', 'NOT_FOUND'), 409: err('Fue ocultada por un administrador', 'CONFLICT') },
      },
      delete: {
        tags: ['Reseñas'],
        summary: 'Borrar mi reseña (o cualquiera si es ADMIN)',
        security: bearer,
        parameters: idPath,
        responses: { 204: { description: 'Borrada' }, 404: err('No existe o no es suya', 'NOT_FOUND') },
      },
    },
    '/reviews/{id}/moderation': {
      patch: {
        tags: ['Reseñas'],
        summary: 'Moderación (ADMIN): ocultar o volver a mostrar una reseña. Las ocultas no cuentan en el promedio.',
        security: bearer,
        parameters: idPath,
        requestBody: body({ hidden: true, reason: 'Lenguaje ofensivo' }),
        responses: { 200: { description: 'Moderada' }, 403: err('No es ADMIN', 'FORBIDDEN') },
      },
    },

    // ---------- Etapa 8: dashboards ----------
    '/dashboard/organizer': {
      get: {
        tags: ['Dashboards'],
        summary: 'Dashboard del organizador (RF-08): eventos, activos, reservaciones, espacios, próximos, ocupación',
        security: bearer,
        parameters: [q('organizerId', 'Solo ADMIN: ver el de un organizador específico')],
        responses: {
          200: {
            description: 'Estadísticas calculadas con aggregate',
            ...json({
              data: {
                events: { total: 5, byStatus: { DRAFT: 1, PUBLISHED: 3, CANCELLED: 1 }, active: 2 },
                availableSpots: 26,
                occupancy: { capacity: 40, taken: 14, pct: 35 },
                reservations: { CONFIRMED: 4, CANCELLED: 1, ticketsUsed: 0, perDayLast30: [{ date: '2026-12-07', count: 4 }] },
                upcomingEvents: [{ id: '...', title: 'Concierto', startDate: '2026-12-20T01:00:00.000Z', capacity: 10, availableSpots: 6, occupancyPct: 40 }],
                rating: { average: 4, count: 3 },
              },
            }),
          },
          403: err('Un ATTENDEE no tiene dashboard de organizador', 'FORBIDDEN'),
        },
      },
    },
    '/dashboard/admin': {
      get: {
        tags: ['Dashboards'],
        summary: 'Dashboard administrativo (RF-09): usuarios, eventos, reservaciones, top eventos, categorías, moderación',
        security: bearer,
        responses: {
          200: {
            description: 'Estadísticas generales',
            ...json({
              data: {
                users: { total: 8, byRole: { ATTENDEE: 5, ORGANIZER: 2, ADMIN: 1 }, inactive: 0 },
                events: { DRAFT: 1, PUBLISHED: 4, CANCELLED: 1 },
                reservations: { CONFIRMED: 6, CANCELLED: 1, ticketsUsed: 0, perDayLast30: [] },
                topEvents: [{ id: '...', title: 'Concierto', reservations: 4, capacity: 10 }],
                eventsByCategory: [{ category: 'Música', events: 5 }],
                moderation: { hiddenReviews: 0 },
              },
            }),
          },
          403: err('No es ADMIN', 'FORBIDDEN'),
        },
      },
    },

    // ---------- Etapa 9: reportes PDF (función serverless) ----------
    '/reports/organizer': {
      post: {
        tags: ['Reportes'],
        summary: 'Genera el reporte PDF del organizador. Lo hace una función Lambda (API Gateway), lo guarda en S3 y devuelve un enlace firmado',
        security: bearer,
        requestBody: { required: false, ...json({ organizerId: '6750f0c2a1b2c3d4e5f60719' }) },
        responses: {
          201: {
            description: 'Reporte generado. El enlace vence en 1 hora (el cuerpo puede ir vacío; organizerId solo lo usa un ADMIN)',
            ...json({
              data: {
                organizerId: '6750f0c2a1b2c3d4e5f60719',
                key: 'reports/organizers/6750f0c2a1b2c3d4e5f60719/report-1765150000000.pdf',
                url: 'https://eventhub-files-dev-....s3.us-east-2.amazonaws.com/reports/...pdf?X-Amz-Signature=...',
                expiresInSeconds: 3600,
                summary: { events: 5, published: 3, confirmed: 4, cancelled: 1, ticketsUsed: 0, occupancyPct: 35 },
              },
            }),
          },
          403: err('Un ATTENDEE no genera reportes', 'FORBIDDEN'),
          502: err('La función serverless falló o no respondió', 'REPORT_SERVICE_ERROR'),
          503: err('Faltan REPORTS_API_URL o REPORTS_API_KEY en el .env', 'REPORTS_NOT_CONFIGURED'),
        },
      },
    },
  },
};