// Punto de entrada: conecta a MongoDB y abre el puerto
const env = require('./config/env');
const app = require('./app');
const { connectDB } = require('./config/db');

async function start() {
  try {
    await connectDB(env.MONGODB_URI);
    app.listen(env.PORT, () => {
      console.log(`EventHub API en http://localhost:${env.PORT}  (docs: /api/docs)`);
    });
  } catch (err) {
    console.error('No se pudo iniciar el servidor:', err.message);
    process.exit(1);
  }
}

start();