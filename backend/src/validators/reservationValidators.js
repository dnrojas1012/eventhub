const { z } = require('zod');
const { RESERVATION_STATUS } = require('../models/Reservation');

const objectId = z.string().regex(/^[a-f0-9]{24}$/, 'Id inválido');
const listQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  status: z.enum(RESERVATION_STATUS).optional(),
});

module.exports = {
  create: { body: z.object({ eventId: objectId }) },
  idParam: { params: z.object({ id: objectId }) },
  cancel: { params: z.object({ id: objectId }), body: z.object({ reason: z.string().trim().max(300).optional() }).optional() }, // el motivo es opcional
  listMine: { query: listQuery },
  listForEvent: { params: z.object({ id: objectId }), query: listQuery },
  listAll: { query: listQuery.extend({ event: objectId.optional() }) },
};