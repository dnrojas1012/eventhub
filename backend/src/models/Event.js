// Modelo de evento (RF-04). Campos mínimos del enunciado: nombre, descripción, categoría, imagen,
// ubicación, fecha y hora, capacidad máxima, espacios disponibles, precio, estado y organizador.
const mongoose = require('mongoose');

const EVENT_STATUS = ['DRAFT', 'PUBLISHED', 'CANCELLED'];

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 5000 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    location: {
      venue: { type: String, required: true, trim: true, maxlength: 120 }, // lugar: "Auditorio UTN"
      address: { type: String, trim: true, maxlength: 200, default: '' },
      city: { type: String, required: true, trim: true, maxlength: 80 },
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    capacity: { type: Number, required: true, min: 1, max: 100000 },
    // Se descuenta con cada reservación (Etapa 5) usando una operación atómica
    availableSpots: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true, min: 0, default: 0 }, // 0 = gratuito
    status: { type: String, enum: EVENT_STATUS, default: 'DRAFT' },
    // Clave del archivo en S3 (no la URL: la URL firmada se genera al consultar y vence)
    imageKey: { type: String, default: null },
    publishedAt: Date,
    cancelledAt: Date,
    cancelReason: { type: String, trim: true, maxlength: 300 },
    // Promedio de calificaciones (Etapa 7). Se recalcula con aggregate cada vez que cambia una reseña
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    // Recordatorio (Etapa 9): lo marca la función serverless al enviarlo, para no repetirlo.
    // Si el organizador cambia la fecha de inicio, vuelve a null y se enviará de nuevo.
    reminderSentAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.imageKey;
        // Organizador y categoría: si vienen "populados" se dejan solo como { id, name }
        for (const field of ['organizer', 'category']) {
          const value = ret[field];
          if (value instanceof mongoose.Types.ObjectId) ret[field] = value.toString();
          else if (value && typeof value === 'object') ret[field] = { id: (value.id ?? value._id).toString(), name: value.name };
        }
        return ret;
      },
    },
  },
);

// Reglas que involucran dos campos: no se pueden expresar con min/max
eventSchema.pre('validate', function checkConsistency() {
  if (this.startDate && this.endDate && this.endDate <= this.startDate) {
    this.invalidate('endDate', 'La fecha de fin debe ser posterior a la de inicio');
  }
  if (this.availableSpots > this.capacity) {
    this.invalidate('availableSpots', 'Los espacios disponibles no pueden superar la capacidad');
  }
});

// "Finalizado" no se guarda: se calcula con la fecha de fin
eventSchema.virtual('isFinished').get(function isFinished() {
  return this.endDate ? this.endDate <= new Date() : false;
});

// Índices según las consultas reales:
eventSchema.index({ status: 1, startDate: 1 }); // listado público: publicados, ordenados por fecha
eventSchema.index({ category: 1, status: 1, startDate: 1 }); // filtro por categoría
eventSchema.index({ organizer: 1, createdAt: -1 }); // "mis eventos" del organizador
// El índice { status, startDate } también sirve a la búsqueda de recordatorios (publicados que empiezan pronto)

module.exports = mongoose.model('Event', eventSchema);
module.exports.EVENT_STATUS = EVENT_STATUS;