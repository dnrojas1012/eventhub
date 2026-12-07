const RefreshToken = require('../models/RefreshToken');

module.exports = {
  create: (data) => RefreshToken.create(data),
  findByHash: (tokenHash) => RefreshToken.findOne({ tokenHash }),
  revokeIfActive: (id) => RefreshToken.findOneAndUpdate(
    { _id: id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { returnDocument: 'after' },
  ),
  revokeByHash: (tokenHash) => RefreshToken.updateOne({ tokenHash, revokedAt: null }, { $set: { revokedAt: new Date() } }),
  revokeAllForUser: (userId) => RefreshToken.updateMany({ user: userId, revokedAt: null }, { $set: { revokedAt: new Date() } }),
};