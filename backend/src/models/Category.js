// Categoría de eventos
const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 50 },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    // En vez de borrar una categoría que ya usan eventos, se desactiva
    isActive: { type: Boolean, default: true },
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

// Nombre único SIN distinguir mayúsculas ni tildes
categorySchema.index({ name: 1 }, { unique: true, collation: { locale: 'es', strength: 1 } });

module.exports = mongoose.model('Category', categorySchema);