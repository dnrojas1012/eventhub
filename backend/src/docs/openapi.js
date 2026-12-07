// Documentacion OpenAPI 3 de la API. Se muestra con Swagger UI en /api/docs
module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'EventHub API',
    version: '1.0.0',
    description: 'API REST de EventHub: plataforma de gestión de eventos y reservaciones (ISW-621, UTN).',
  },
  servers: [{ url: '/api' }],
  components: {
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
          200: {
            description: 'La API y la base de datos están funcionando',
            content: {
              'application/json': {
                example: { data: { status: 'ok', database: 'up', uptimeSeconds: 12, timestamp: '2026-12-02T18:00:00.000Z' } },
              },
            },
          },
          503: { description: 'La base de datos no responde' },
        },
      },
    },
  },
};