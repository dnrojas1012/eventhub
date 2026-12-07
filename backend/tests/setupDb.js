require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');

const uri = process.env.MONGODB_URI_TEST;

beforeAll(async () => {
  if (!uri) throw new Error('Falta MONGODB_URI_TEST en el archivo .env');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });

  const dbName = mongoose.connection.name;
  if (!dbName.endsWith('_test')) {
    await mongoose.disconnect();
    throw new Error(`Por seguridad, las pruebas solo corren en una base que termine en "_test" (actual: "${dbName}")`);
  }
}, 60000);

afterEach(async () => {
  if (mongoose.connection.readyState !== 1) return;
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
});