// Reservación: Regla del sistema: 1 reservación = 1 espacio = 1 entrada,
// y una persona tiene como máximo UNA reservación activa por evento.
const mongoose = require('mongoose');

const RESERVATION_STATUS = ['CONFIRMED', 'CANCELLED'];
const CANCELLED_BY = ['ATTENDEE', 'ORGANIZER', 'ADMIN'];

const reservationSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Sin pagos (respuesta del profesor): la reservación se confirma de inmediato
    status: { type: String, enum: RESERVATION_STATUS, default: 'CONFIRMED' },
    cancelledAt: Date,
    cancelledBy: { type: String, enum: CANCELLED_BY },
    cancelReason: { type: String, trim: true, maxlength: 300 },
  },
  {
    timestamps: true, // createdAt = fecha de la reservación
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

reservationSchema.index(
  { event: 1, user: 1 },
  { unique: true, partialFilterExpression: { status: 'CONFIRMED' } },
);
reservationSchema.index({ user: 1, createdAt: -1 }); // historial del asistente
reservationSchema.index({ event: 1, status: 1, createdAt: -1 }); // reservaciones de un evento (organizador)

module.exports = mongoose.model('Reservation', reservationSchema);
module.exports.RESERVATION_STATUS = RESERVATION_STATUS;