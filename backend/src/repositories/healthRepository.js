// Repository: unica capa que habla directamente con la base de datos
const mongoose = require('mongoose');

async function pingDatabase() {
  // readyState 1 = conectado
  if (mongoose.connection.readyState !== 1) return false;
  await mongoose.connection.db.admin().command({ ping: 1 });
  return true;
}

module.exports = { pingDatabase };