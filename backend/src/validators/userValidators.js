const { z } = require('zod');
const { ROLES } = require('../models/User');

const objectId = z.string().regex(/^[a-f0-9]{24}$/, 'Id inválido');

module.exports = {
  list: {
    query: z.object({
      page: z.coerce.number().int().positive().optional(),
      limit: z.coerce.number().int().positive().max(100).optional(),
      role: z.enum(ROLES).optional(),
      search: z.string().trim().max(80).optional(),
    }),
  },
  changeRole: { params: z.object({ id: objectId }), body: z.object({ role: z.enum(ROLES) }) },
  setActive: { params: z.object({ id: objectId }), body: z.object({ isActive: z.boolean() }) },
};