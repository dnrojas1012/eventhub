// Reseña de un evento (RF-07): calificación de 1 a 5 + comentario opcional.
// Una por persona y evento. El ADMIN puede ocultarla (moderación).
const mongoose = require('mongoose');

const REVIEW_STATUS = ['VISIBLE', 'HIDDEN'];

const reviewSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    comment: { type: String, trim: true, maxlength: 1000, default: '' },
    status: { type: String, enum: REVIEW_STATUS, default: 'VISIBLE' },
    moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    moderatedAt: Date,
    moderationReason: { type: String, trim: true, maxlength: 300 },
  },
  {
    timestamps: true,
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

reviewSchema.index({ event: 1, user: 1 }, { unique: true }); // una reseña por persona y evento
reviewSchema.index({ event: 1, status: 1, createdAt: -1 }); // listado de reseñas visibles de un evento

module.exports = mongoose.model('Review', reviewSchema);
module.exports.REVIEW_STATUS = REVIEW_STATUS;