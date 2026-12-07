// Recordatorio de eventos próximos (RF-10). EventBridge Scheduler la ejecuta CADA HORA.
// Busca eventos publicados que empiezan en las próximas 24 horas y que todavía no tienen
// recordatorio, y le escribe a cada persona con una reservación confirmada.
const { getDb } = require('./db');
const { sendMail } = require('./mailer');
const { fmtDate } = require('./pdf');

exports.handler = async () => {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 3600 * 1000);
  const db = await getDb();
  const events = db.collection('events');

  // reminderSentAt: null también encuentra eventos que no tienen el campo
  const pending = await events.find({ status: 'PUBLISHED', startDate: { $gt: now, $lte: in24h }, reminderSentAt: null }).toArray();

  let emails = 0;
  for (const ev of pending) {
    // "Reclamar" el evento de forma ATÓMICA: si dos ejecuciones coinciden, solo una lo marca
    // (modifiedCount = 1) y solo esa envía. Así no llegan recordatorios repetidos.
    const claim = await events.updateOne({ _id: ev._id, reminderSentAt: null }, { $set: { reminderSentAt: now } });
    if (claim.modifiedCount !== 1) continue;

    const reservations = await db.collection('reservations').find({ event: ev._id, status: 'CONFIRMED' }, { projection: { user: 1 } }).toArray();
    const users = await db.collection('users').find({ _id: { $in: reservations.map((r) => r.user) } }, { projection: { name: 1, email: 1 } }).toArray();

    for (const user of users) {
      try {
        await sendMail({
          to: user.email,
          subject: `EventHub: recordatorio - ${ev.title} es pronto`,
          html: `<p>Hola ${user.name}:</p>
                 <p>Le recordamos que <strong>${ev.title}</strong> empieza el <strong>${fmtDate(ev.startDate)}</strong>
                 en ${ev.location?.venue || ''}, ${ev.location?.city || ''}.</p>
                 <p>Lleve su entrada con el código QR (la encuentra en "Mis entradas" de EventHub).</p>`,
        });
        emails += 1;
      } catch (err) {
        console.error(`No se pudo enviar el recordatorio a ${user._id}:`, err.message);
      }
    }
    console.log(`Recordatorio de "${ev.title}": ${users.length} asistente(s)`);
  }

  console.log(`Recordatorios: ${pending.length} evento(s) revisados, ${emails} correo(s) enviados`);
  return { events: pending.length, emails };
};