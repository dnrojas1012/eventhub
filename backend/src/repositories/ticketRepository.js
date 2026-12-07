// Acceso a datos de entradas.
const Ticket = require('../models/Ticket');

const EVENT_FIELDS = 'title startDate endDate location status organizer';

module.exports = {
  async create(data, session) {
    const [ticket] = await Ticket.create([data], { session });
    return ticket;
  },

  findById: (id) => Ticket.findById(id),
  // ¿Asistió? = tiene una entrada de ese evento que fue validada en el acceso (USED)
  hasAttended: async (eventId, userId) => Boolean(await Ticket.exists({ event: eventId, user: userId, status: 'USED' })),
  findByIdPopulated: (id) => Ticket.findById(id)
    .populate({ path: 'event', select: EVENT_FIELDS })
    .populate({ path: 'user', select: 'name email' }),

  // Marca la entrada como USADA solo si sigue VALID. Es ATÓMICO: si dos lectores escanean
  // la misma entrada al mismo tiempo, solo uno la encuentra VALID; el otro recibe null.
  markUsedIfValid: (id, validatorId) => Ticket.findOneAndUpdate(
    { _id: id, status: 'VALID' },
    { $set: { status: 'USED', usedAt: new Date(), validatedBy: validatorId } },
    { returnDocument: 'after' },
  ).populate({ path: 'event', select: EVENT_FIELDS }).populate({ path: 'user', select: 'name email' }),

  cancelByReservation: (reservationId, session) => Ticket.updateOne(
    { reservation: reservationId, status: 'VALID' },
    { $set: { status: 'CANCELLED' } },
    { session },
  ),
  cancelAllForEvent: (eventId, session) => Ticket.updateMany(
    { event: eventId, status: 'VALID' },
    { $set: { status: 'CANCELLED' } },
    { session },
  ),

  async listByUser(userId, { status, skip, limit }) {
    const filter = { user: userId };
    if (status) filter.status = status;
    const [items, total] = await Promise.all([
      Ticket.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate({ path: 'event', select: EVENT_FIELDS }),
      Ticket.countDocuments(filter),
    ]);
    return { items, total };
  },
};