const { z } = require('zod');
const { EVENT_STATUS } = require('../models/Event');

const objectId = z.string().regex(/^[a-f0-9]{24}$/, 'Id inválido');
// Fechas en formato ISO 8601
const isoDate = z.coerce.date({ error: 'Fecha inválida (use formato ISO 8601)' });

const location = z.object({
  venue: z.string().trim().min(2).max(120),
  address: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(80),
});

const eventFields = {
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(5000),
  category: objectId,
  location,
  startDate: isoDate,
  endDate: isoDate,
  capacity: z.number().int().min(1).max(100000),
  price: z.number().min(0).max(10000000),
};

const listFilters = {
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().trim().max(80).optional(),
  category: objectId.optional(),
  city: z.string().trim().max(80).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  free: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(['date', '-date', 'price', '-price', 'newest']).optional(),
};

const idParam = { params: z.object({ id: objectId }) };

module.exports = {
  listPublic: {
    query: z.object({ ...listFilters, includePast: z.enum(['true', 'false']).transform((v) => v === 'true').optional() }),
  },
  listManage: {
    query: z.object({ ...listFilters, status: z.enum(EVENT_STATUS).optional(), organizer: objectId.optional() }),
  },
  idParam,
  create: {
    body: z.object({ ...eventFields, price: eventFields.price.default(0) })
      .refine((b) => b.endDate > b.startDate, { message: 'La fecha de fin debe ser posterior a la de inicio', path: ['endDate'] }),
  },
  update: {
    ...idParam,
    body: z.object({ ...eventFields, location: location.partial() }).partial()
      .refine((b) => Object.keys(b).length > 0, 'Envíe al menos un campo'),
  },
  cancel: { ...idParam, body: z.object({ reason: z.string().trim().min(5).max(300) }) },
};