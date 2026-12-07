// Acceso a datos de reservaciones. Las funciones que reciben "session" corren dentro de una transacción.
const Reservation = require('../models/Reservation');

const EVENT_FIELDS = 'title startDate endDate location status price organizer imageKey';

module.exports = {
  async create(data, session) {
    const [reservation] = await Reservation.create([data], { session }); // con session, create recibe un arreglo
    return reservation;
  },

  findById: (id) => Reservation.findById(id),
  findByIdPopulated: (id) => Reservation.findById(id)
    .populate({ path: 'event', select: EVENT_FIELDS })
    .populate({ path: 'user', select: 'name email' }),

  // Solo cancela si sigue CONFIRMED (atómico: dos cancelaciones simultáneas no devuelven dos espacios)
  cancelIfConfirmed: (id, update, session) => Reservation.findOneAndUpdate(
    { _id: id, status: 'CONFIRMED' },
    { $set: { status: 'CANCELLED', cancelledAt: new Date(), ...update } },
    { returnDocument: 'after', session },
  ),

  findConfirmedByEvent: (eventId, session) => Reservation.find({ event: eventId, status: 'CONFIRMED' })
    .populate({ path: 'user', select: 'name email' })
    .session(session),

  cancelAllForEvent: (eventId, update, session) => Reservation.updateMany(
    { event: eventId, status: 'CONFIRMED' },
    { $set: { status: 'CANCELLED', cancelledAt: new Date(), ...update } },
    { session },
  ),

  async listByUser(userId, { status, skip, limit }) {
    const filter = { user: userId };
    if (status) filter.status = status;
    const [items, total] = await Promise.all([
      Reservation.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate({ path: 'event', select: EVENT_FIELDS }),
      Reservation.countDocuments(filter),
    ]);
    return { items, total };
  },

  async listAll({ status, event, skip, limit }) {
    const filter = {};
    if (status) filter.status = status;
    if (event) filter.event = event;
    const [items, total] = await Promise.all([
      Reservation.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
        .populate({ path: 'event', select: 'title startDate status' })
        .populate({ path: 'user', select: 'name email' }),
      Reservation.countDocuments(filter),
    ]);
    return { items, total };
  },

  async listByEvent(eventId, { status, skip, limit }) {
    const filter = { event: eventId };
    if (status) filter.status = status;
    const [items, total] = await Promise.all([
      Reservation.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate({ path: 'user', select: 'name email' }),
      Reservation.countDocuments(filter),
    ]);
    return { items, total };
  },
};