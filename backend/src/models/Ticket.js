// Entrada digital (RF-06). Cada reservación confirmada genera UNA entrada.
// Incluye: identificador único (code), evento, asistente, fecha de reservación y QR.
const mongoose = require('mongoose');

const TICKET_STATUS = ['VALID', 'USED', 'CANCELLED'];

const ticketSchema = new mongoose.Schema(
  {
    // Código legible para mostrar en la entrada, ej. "EH-7K3Q9XPA"
    code: { type: String, required: true, unique: true },
    reservation: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation', required: true, unique: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: TICKET_STATUS, default: 'VALID' },
    usedAt: Date,
    validatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true, // createdAt = fecha en que se emitió (la misma de la reservación)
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

ticketSchema.index({ user: 1, createdAt: -1 }); // "mis entradas"
ticketSchema.index({ event: 1, status: 1 }); // validación y estadísticas por evento

module.exports = mongoose.model('Ticket', ticketSchema);
module.exports.TICKET_STATUS = TICKET_STATUS;