const { z } = require('zod');

const objectId = z.string().regex(/^[a-f0-9]{24}$/, 'Id inválido');

module.exports = {
  // El cuerpo es opcional: un ORGANIZER puede mandar la petición vacía.
  // organizerId solo lo toma en cuenta el servicio si quien pide es ADMIN.
  organizer: { body: z.object({ organizerId: objectId.optional() }).default({}) },
};