const { z } = require('zod');
const { TICKET_STATUS } = require('../models/Ticket');

const objectId = z.string().regex(/^[a-f0-9]{24}$/, 'Id inválido');

module.exports = {
  listMine: {
    query: z.object({
      page: z.coerce.number().int().positive().optional(),
      limit: z.coerce.number().int().positive().max(100).optional(),
      status: z.enum(TICKET_STATUS).optional(),
    }),
  },
  idParam: { params: z.object({ id: objectId }) },
  // Lo que leyó el escáner del QR (texto)
  validate: { body: z.object({ qr: z.string().trim().min(10).max(200) }) },
};