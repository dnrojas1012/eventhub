// Crea (o actualiza) el primer ADMIN
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME || 'Administrador';
  if (!email || !password) throw new Error('Defina SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD en el .env');

  await connectDB(env.MONGODB_URI);
  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await User.findOneAndUpdate(
    { email: email.toLowerCase() },
    { $set: { name, passwordHash, role: 'ADMIN', emailVerified: true, isActive: true } },
    { upsert: true, returnDocument: 'after' },
  );
  console.log(`Administrador listo: ${admin.email}`);
  await disconnectDB();
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});