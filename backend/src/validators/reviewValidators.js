const { z } = require('zod');

const objectId = z.string().regex(/^[a-f0-9]{24}$/, 'Id inválido');
const rating = z.number().int('La calificación debe ser un número entero').min(1).max(5);
const comment = z.string().trim().max(1000);

module.exports = {
  listForEvent: {
    params: z.object({ id: objectId }),
    query: z.object({
      page: z.coerce.number().int().positive().optional(),
      limit: z.coerce.number().int().positive().max(100).optional(),
      includeHidden: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
    }),
  },
  create: { params: z.object({ id: objectId }), body: z.object({ rating, comment: comment.optional() }) },
  update: {
    params: z.object({ id: objectId }),
    body: z.object({ rating, comment }).partial().refine((b) => Object.keys(b).length > 0, 'Envíe al menos un campo'),
  },
  idParam: { params: z.object({ id: objectId }) },
  moderate: { params: z.object({ id: objectId }), body: z.object({ hidden: z.boolean(), reason: z.string().trim().min(3).max(300) }) },
};