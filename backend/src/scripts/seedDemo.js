// Carga DATOS DE DEMOSTRACIÓN para la presentación: categorías, 2 organizadores, 6 asistentes,
// eventos (próximos, finalizados, borrador y cancelado), reservaciones con su entrada,
// entradas validadas y reseñas. Así los dashboards y el catálogo no salen vacíos.
//
// Uso: npm run seed:demo   (lee SEED_DEMO_PASSWORD del .env: será la contraseña de las cuentas demo)
//
// Es repetible: primero BORRA solo lo que creó antes (usuarios @demo.eventhub.test y sus datos)
// y lo vuelve a crear. No toca usuarios ni eventos reales.
// Si S3_BUCKET está configurado, sube una imagen generada para cada evento publicado.
const crypto = require('crypto');
const zlib = require('zlib');
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Event = require('../models/Event');
const Reservation = require('../models/Reservation');
const Ticket = require('../models/Ticket');
const Review = require('../models/Review');
const RefreshToken = require('../models/RefreshToken');
const storageService = require('../services/storageService');

const DOMAIN = '@demo.eventhub.test';
const DAY = 24 * 3600 * 1000;
const HOUR = 3600 * 1000;
const now = Date.now();
const at = (days, hour = 19) => {
  const d = new Date(now + days * DAY);
  d.setUTCHours(hour + 6, 0, 0, 0); // hora de Costa Rica (UTC-6)
  return d;
};

// ---------- Imagen PNG generada (degradado de color), sin librerías ----------
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function gradientPng([r1, g1, b1], [r2, g2, b2], width = 800, height = 450) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 3 + 1);
    raw[row] = 0; // sin filtro
    for (let x = 0; x < width; x += 1) {
      const t = (x / width + y / height) / 2;
      const i = row + 1 + x * 3;
      raw[i] = Math.round(r1 + (r2 - r1) * t);
      raw[i + 1] = Math.round(g1 + (g2 - g1) * t);
      raw[i + 2] = Math.round(b1 + (b2 - b1) * t);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}
const PALETTES = [[[51, 70, 211], [123, 92, 214]], [[220, 80, 60], [245, 170, 60]], [[20, 140, 120], [80, 200, 160]], [[40, 40, 60], [110, 90, 200]], [[200, 50, 120], [250, 140, 120]]];

const ticketCode = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return `EH-${Array.from(crypto.randomBytes(8), (b) => alphabet[b % alphabet.length]).join('')}`;
};

async function cleanPrevious() {
  const users = await User.find({ email: { $regex: `${DOMAIN.replace(/\./g, '\\.')}$` } }, '_id');
  const userIds = users.map((u) => u._id);
  const events = await Event.find({ organizer: { $in: userIds } }, '_id imageKey');
  const eventIds = events.map((e) => e._id);
  const either = { $or: [{ event: { $in: eventIds } }, { user: { $in: userIds } }] };
  await Promise.all([Review.deleteMany(either), Ticket.deleteMany(either), Reservation.deleteMany(either), RefreshToken.deleteMany({ user: { $in: userIds } })]);
  await Promise.all(events.map((e) => storageService.deleteFile(e.imageKey)));
  await Event.deleteMany({ _id: { $in: eventIds } });
  await User.deleteMany({ _id: { $in: userIds } });
  console.log(`Datos demo anteriores borrados: ${users.length} usuarios, ${events.length} eventos`);
}

async function main() {
  const password = process.env.SEED_DEMO_PASSWORD;
  if (!password || password.length < 8) throw new Error('Defina SEED_DEMO_PASSWORD en el .env (mínimo 8 caracteres, con mayúscula, minúscula y número)');
  await connectDB(env.MONGODB_URI);
  await cleanPrevious();

  // Categorías (si ya existen, se reutilizan)
  const categoryNames = [['Música', 'Conciertos y festivales'], ['Tecnología', 'Charlas, talleres y hackatones'], ['Deportes', 'Carreras y torneos'], ['Cultura', 'Teatro, cine y exposiciones'], ['Educación', 'Cursos y conferencias']];
  const cats = {};
  for (const [name, description] of categoryNames) {
    cats[name] = (await Category.findOne({ name }).collation({ locale: 'es', strength: 1 })) || (await Category.create({ name, description }));
  }

  // Usuarios
  const passwordHash = await bcrypt.hash(password, 12);
  const mk = (name, local, role) => User.create({ name, email: `${local}${DOMAIN}`, passwordHash, role, emailVerified: true });
  const org1 = await mk('Laura Méndez (demo)', 'organizadora', 'ORGANIZER');
  const org2 = await mk('Carlos Vargas (demo)', 'organizador', 'ORGANIZER');
  const people = [['Ana Solís', 'ana'], ['Beto Jiménez', 'beto'], ['Carla Rojas', 'carla'], ['Diego Mora', 'diego'], ['Elena Castro', 'elena'], ['Fabián Arias', 'fabian']];
  const attendees = [];
  for (const [name, local] of people) attendees.push(await mk(`${name} (demo)`, local, 'ATTENDEE'));

  // Eventos: [organizador, título, categoría, ciudad, días desde hoy, capacidad, precio, estado, cuántos reservan, ¿finalizado con asistencia?]
  const plan = [
    [org1, 'Festival de Jazz San Carlos', 'Música', 'Ciudad Quesada', 12, 120, 5000, 'PUBLISHED', 5],
    [org1, 'Taller de Nuxt y Vue 3', 'Tecnología', 'Ciudad Quesada', 5, 25, 0, 'PUBLISHED', 6],
    [org1, 'Noche de cine al aire libre', 'Cultura', 'Florencia', 20, 80, 0, 'PUBLISHED', 3],
    [org1, 'Hackatón UTN 2026', 'Tecnología', 'Ciudad Quesada', -10, 40, 0, 'PUBLISHED', 6, true],
    [org1, 'Concierto acústico (borrador)', 'Música', 'Aguas Zarcas', 30, 60, 3000, 'DRAFT', 0],
    [org1, 'Feria gastronómica', 'Cultura', 'Pital', 8, 200, 2000, 'CANCELLED', 0],
    [org2, 'Carrera 10K Ciudad Quesada', 'Deportes', 'Ciudad Quesada', 15, 300, 8000, 'PUBLISHED', 4],
    [org2, 'Conferencia de ciberseguridad', 'Educación', 'La Fortuna', 3, 10, 0, 'PUBLISHED', 6],
    [org2, 'Torneo de ajedrez', 'Deportes', 'Venecia', -4, 30, 1000, 'PUBLISHED', 4, true],
  ];

  let created = 0;
  for (const [i, [organizer, title, catName, city, days, capacity, price, status, reservedBy, attended]] of plan.entries()) {
    const startDate = at(days);
    const event = new Event({
      title, category: cats[catName]._id, organizer: organizer._id, capacity, price, status, startDate,
      endDate: new Date(startDate.getTime() + 3 * HOUR),
      description: `${title}: evento de demostración de EventHub. Actividad abierta al público en ${city}, San Carlos.`,
      location: { venue: catName === 'Deportes' ? 'Polideportivo' : 'Auditorio UTN', city },
      availableSpots: capacity - (status === 'CANCELLED' ? 0 : reservedBy),
      publishedAt: status === 'DRAFT' ? undefined : new Date(now - 20 * DAY),
      ...(status === 'CANCELLED' ? { cancelledAt: new Date(now - DAY), cancelReason: 'Evento de demostración cancelado por lluvia' } : {}),
    });
    if (status !== 'DRAFT' && env.S3_BUCKET) {
      const [c1, c2] = PALETTES[i % PALETTES.length];
      event.imageKey = await storageService.uploadEventImage(event.id, gradientPng(c1, c2));
    }
    await event.save();

    // Reservaciones con fecha repartida en los últimos 20 días (para el gráfico por día)
    let sum = 0;
    let count = 0;
    for (const [k, person] of attendees.slice(0, reservedBy).entries()) {
      const createdAt = new Date(now - ((k * 3 + i) % 20) * DAY - k * HOUR);
      const reservation = await Reservation.create({ event: event._id, user: person._id });
      await Reservation.collection.updateOne({ _id: reservation._id }, { $set: { createdAt, updatedAt: createdAt } });
      const used = attended && k < reservedBy - 1; // en los finalizados, todos menos uno asistieron
      const ticket = await Ticket.create({
        code: ticketCode(), reservation: reservation._id, event: event._id, user: person._id,
        status: used ? 'USED' : 'VALID', ...(used ? { usedAt: new Date(startDate.getTime() + 10 * 60 * 1000), validatedBy: organizer._id } : {}),
      });
      await Ticket.collection.updateOne({ _id: ticket._id }, { $set: { createdAt, updatedAt: createdAt } });
      // Reseñas: solo de quienes asistieron (misma regla que la API)
      if (used) {
        const rating = [5, 4, 5, 3, 4][k % 5];
        await Review.create({ event: event._id, user: person._id, rating, comment: ['¡Excelente organización!', 'Muy bueno, repetiría.', 'Me encantó.', 'Bien, aunque empezó tarde.', 'Buen ambiente.'][k % 5] });
        sum += rating;
        count += 1;
      }
    }
    if (count) await Event.updateOne({ _id: event._id }, { $set: { ratingAvg: Math.round((sum / count) * 10) / 10, ratingCount: count } });
    created += 1;
  }

  console.log(`Datos demo creados: ${created} eventos, ${attendees.length} asistentes, 2 organizadores.`);
  console.log(`Cuentas (contraseña = SEED_DEMO_PASSWORD): organizadora${DOMAIN}, organizador${DOMAIN}, ana${DOMAIN}, beto${DOMAIN}, ...`);
  if (!env.S3_BUCKET) console.log('Aviso: S3_BUCKET no está configurado, los eventos quedaron sin imagen.');
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});