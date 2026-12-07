// Acceso a datos de reseñas.
const mongoose = require('mongoose');
const Review = require('../models/Review');
const Event = require('../models/Event');

module.exports = {
  create: (data) => Review.create(data),
  findById: (id) => Review.findById(id),
  findByIdPopulated: (id) => Review.findById(id).populate({ path: 'user', select: 'name' }),
  updateById: (id, update) => Review.findByIdAndUpdate(id, update, { returnDocument: 'after', runValidators: true })
    .populate({ path: 'user', select: 'name' }),
  deleteById: (id) => Review.findByIdAndDelete(id),

  async listByEvent(eventId, { includeHidden, skip, limit }) {
    const filter = { event: eventId };
    if (!includeHidden) filter.status = 'VISIBLE';
    const [items, total] = await Promise.all([
      Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate({ path: 'user', select: 'name' }),
      Review.countDocuments(filter),
    ]);
    return { items, total };
  },

  // Recalcula el promedio con aggregate (solo reseñas VISIBLES) y lo guarda en el evento
  async recalculateEventRating(eventId) {
    const [stats] = await Review.aggregate([
      { $match: { event: new mongoose.Types.ObjectId(String(eventId)), status: 'VISIBLE' } },
      { $group: { _id: '$event', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    const ratingAvg = stats ? Math.round(stats.avg * 10) / 10 : 0; // un decimal: 4.3
    const ratingCount = stats ? stats.count : 0;
    await Event.updateOne({ _id: eventId }, { $set: { ratingAvg, ratingCount } });
    return { average: ratingAvg, count: ratingCount };
  },
};