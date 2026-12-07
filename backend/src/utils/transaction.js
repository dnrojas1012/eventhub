// Ejecuta varias operaciones como UNA sola: o se guardan todas o ninguna
const mongoose = require('mongoose');

async function withTransaction(work) {
  let result;
  await mongoose.connection.transaction(async (session) => {
    result = await work(session);
  });
  return result;
}

module.exports = withTransaction;