const mongoose = require('mongoose');

const ROLES = ['ATTENDEE', 'ORGANIZER', 'ADMIN'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false }, // vacío si solo entra con Google
    googleId: { type: String, unique: true, sparse: true }, // sparse: permite muchos usuarios sin googleId
    role: { type: String, enum: ROLES, default: 'ATTENDEE' },
    isActive: { type: Boolean, default: true },
    emailVerified: { type: Boolean, default: false },

    // Tokens de un solo uso (solo el hash) con fecha de expiración
    emailVerifyTokenHash: { type: String, select: false },
    emailVerifyExpires: { type: Date, select: false },
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },

    // Protección contra fuerza bruta: bloqueo temporal tras varios intentos fallidos
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        for (const f of ['passwordHash', 'emailVerifyTokenHash', 'emailVerifyExpires', 'resetTokenHash',
          'resetTokenExpires', 'failedLoginAttempts', 'lockUntil', 'googleId']) delete ret[f];
        return ret;
      },
    },
  },
);

userSchema.index({ role: 1, createdAt: -1 }); // listados del admin filtrados por rol

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;