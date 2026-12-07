// Conexión a MongoDB Atlas desde Lambda (driver oficial "mongodb").
// La conexión se guarda FUERA del handler: si Lambda reutiliza el mismo contenedor
// ("arranque en caliente"), no se vuelve a conectar en cada ejecución.
const { MongoClient, ObjectId } = require('mongodb');

let clientPromise = null;

async function getDb() {
  if (!clientPromise) {
    const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000, maxPoolSize: 5 });
    // Si la conexión falla, se olvida la promesa para reintentar en la siguiente ejecución
    clientPromise = client.connect().catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  const client = await clientPromise;
  return client.db(); // usa la base que viene en la cadena de conexión (eventhub)
}

module.exports = { getDb, ObjectId };