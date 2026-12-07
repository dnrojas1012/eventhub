// Acceso a datos de usuarios
const User = require('../models/User');

const SENSITIVE = '+passwordHash +failedLoginAttempts +lockUntil';

module.exports = {
  create: (data) => User.create(data),
  findById: (id) => User.findById(id),
  findByEmail: (email) => User.findOne({ email: email.toLowerCase() }),
  findByEmailWithSecrets: (email) => User.findOne({ email: email.toLowerCase() }).select(SENSITIVE),
  findByGoogleId: (googleId) => User.findOne({ googleId }),
  updateById: (id, update) => User.findByIdAndUpdate(id, update, { returnDocument: 'after', runValidators: true }),

  consumeEmailVerifyToken: (tokenHash) => User.findOneAndUpdate(
    { emailVerifyTokenHash: tokenHash, emailVerifyExpires: { $gt: new Date() } },
    { $set: { emailVerified: true }, $unset: { emailVerifyTokenHash: 1, emailVerifyExpires: 1 } },
    { returnDocument: 'after' },
  ),
  consumeResetToken: (tokenHash, passwordHash) => User.findOneAndUpdate(
    { resetTokenHash: tokenHash, resetTokenExpires: { $gt: new Date() } },
    {
      $set: { passwordHash, failedLoginAttempts: 0 },
      $unset: { resetTokenHash: 1, resetTokenExpires: 1, lockUntil: 1 },
    },
    { returnDocument: 'after' },
  ),

  async list({ role, search, skip, limit }) {
    const filter = {};
    if (role) filter.role = role;
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); // escapa caracteres especiales
      filter.$or = [{ name: rx }, { email: rx }];
    }
    const [items, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);
    return { items, total };
  },
};