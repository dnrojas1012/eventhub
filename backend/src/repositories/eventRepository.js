// Acceso a datos de eventos
const Event = require('../models/Event');

const POPULATE = [
  { path: 'category', select: 'name' },
  { path: 'organizer', select: 'name' },
];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Convierte los filtros de la petición en un filtro de MongoDB
function buildFilter(f) {
  const filter = {};
  if (f.status) filter.status = f.status;
  if (f.organizer) filter.organizer = f.organizer;
  if (f.category) filter.category = f.category;
  if (f.city) filter['location.city'] = new RegExp(escapeRegex(f.city), 'i');
  if (f.search) {
    const rx = new RegExp(escapeRegex(f.search), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { 'location.venue': rx }, { 'location.city': rx }];
  }
  if (f.from || f.to) {
    filter.startDate = {};
    if (f.from) filter.startDate.$gte = f.from;
    if (f.to) filter.startDate.$lte = f.to;
  }
  if (f.onlyUpcoming) filter.endDate = { $gt: new Date() }; // oculta los que ya terminaron
  if (f.free) filter.price = 0;
  else if (f.maxPrice !== undefined) filter.price = { $lte: f.maxPrice };
  return filter;
}

const SORTS = {
  date: { startDate: 1 },
  '-date': { startDate: -1 },
  price: { price: 1, startDate: 1 },
  '-price': { price: -1, startDate: 1 },
  newest: { createdAt: -1 },
};

module.exports = {
  create: (data) => Event.create(data),
  findById: (id) => Event.findById(id),
  findByIdPopulated: (id) => Event.findById(id).populate(POPULATE),
  countByCategory: (categoryId) => Event.countDocuments({ category: categoryId }),

  async list(filters, { skip, limit }) {
    const filter = buildFilter(filters);
    const [items, total] = await Promise.all([
      Event.find(filter).sort(SORTS[filters.sort] || SORTS.date).skip(skip).limit(limit).populate(POPULATE),
      Event.countDocuments(filter),
    ]);
    return { items, total };
  },

  updateById: (id, update) => Event.findByIdAndUpdate(id, update, { returnDocument: 'after', runValidators: true }).populate(POPULATE),

  changeCapacity: (id, oldCapacity, newCapacity) => {
    const delta = newCapacity - oldCapacity;
    return Event.findOneAndUpdate(
      { _id: id, capacity: oldCapacity, availableSpots: { $gte: Math.max(0, -delta) } },
      { $set: { capacity: newCapacity }, $inc: { availableSpots: delta } },
      { returnDocument: 'after' },
    ).populate(POPULATE);
  },

  // Cambio de estado condicionado al estado actual (evita publicar dos veces o cancelar un cancelado)
  transition: (id, fromStatuses, update) => Event.findOneAndUpdate(
    { _id: id, status: { $in: fromStatuses } },
    update,
    { returnDocument: 'after' },
  ).populate(POPULATE),
};