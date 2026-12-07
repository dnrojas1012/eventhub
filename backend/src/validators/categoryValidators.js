const { z } = require('zod');

const objectId = z.string().regex(/^[a-f0-9]{24}$/, 'Id inválido');
const fields = {
  name: z.string().trim().min(2).max(50),
  description: z.string().trim().max(200),
  isActive: z.boolean(),
};

module.exports = {
  list: { query: z.object({ includeInactive: z.enum(['true', 'false']).optional() }) },
  create: { body: z.object({ name: fields.name, description: fields.description.optional() }) },
  update: {
    params: z.object({ id: objectId }),
    body: z.object(fields).partial().refine((b) => Object.keys(b).length > 0, 'Envíe al menos un campo'),
  },
  remove: { params: z.object({ id: objectId }) },
};