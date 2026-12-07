// Consulta los eventos y reservaciones de un organizador y calcula sus estadísticas.
// Son consultas reales a la misma base que usa el backend (colecciones events, reservations, tickets, users).
const { ObjectId } = require('./db');

const STATUS_ES = { DRAFT: 'Borrador', PUBLISHED: 'Publicado', CANCELLED: 'Cancelado' };
const pct = (part, total) => (total ? Math.round((part / total) * 1000) / 10 : 0);

async function organizerReport(db, organizerId, now = new Date()) {
  const orgId = new ObjectId(String(organizerId));
  const organizer = await db.collection('users').findOne({ _id: orgId }, { projection: { name: 1, email: 1 } });
  if (!organizer) return null;

  const events = await db.collection('events')
    .find({ organizer: orgId }, { projection: { title: 1, status: 1, startDate: 1, endDate: 1, capacity: 1, availableSpots: 1, ratingAvg: 1, ratingCount: 1 } })
    .sort({ startDate: 1 })
    .toArray();
  const ids = events.map((e) => e._id);
  const since = new Date(now.getTime() - 24 * 3600 * 1000);

  // Reservaciones por evento y estado, entradas usadas por evento, y reservaciones nuevas de las últimas 24 h
  const [byEventStatus, usedByEvent, newLast24h] = await Promise.all([
    db.collection('reservations').aggregate([
      { $match: { event: { $in: ids } } },
      { $group: { _id: { event: '$event', status: '$status' }, count: { $sum: 1 } } },
    ]).toArray(),
    db.collection('tickets').aggregate([
      { $match: { event: { $in: ids }, status: 'USED' } },
      { $group: { _id: '$event', count: { $sum: 1 } } },
    ]).toArray(),
    db.collection('reservations').countDocuments({ event: { $in: ids }, status: 'CONFIRMED', createdAt: { $gte: since } }),
  ]);

  const count = (rows, eventId, status) => rows.find((r) => String(r._id.event ?? r._id) === String(eventId) && (!status || r._id.status === status))?.count || 0;

  const rows = events.map((e) => {
    const taken = e.capacity - e.availableSpots;
    return {
      title: e.title,
      status: e.endDate <= now && e.status === 'PUBLISHED' ? 'Finalizado' : STATUS_ES[e.status],
      startDate: e.startDate,
      capacity: e.capacity,
      taken,
      occupancyPct: pct(taken, e.capacity),
      confirmed: count(byEventStatus, e._id, 'CONFIRMED'),
      cancelled: count(byEventStatus, e._id, 'CANCELLED'),
      used: usedByEvent.find((u) => String(u._id) === String(e._id))?.count || 0,
      rating: e.ratingCount ? `${e.ratingAvg} (${e.ratingCount})` : '-',
    };
  });

  const published = events.filter((e) => e.status === 'PUBLISHED');
  const capacity = published.reduce((s, e) => s + e.capacity, 0);
  const taken = published.reduce((s, e) => s + (e.capacity - e.availableSpots), 0);
  const sum = (field) => rows.reduce((s, r) => s + r[field], 0);

  return {
    organizer: { id: String(organizer._id), name: organizer.name, email: organizer.email },
    generatedAt: now,
    summary: {
      events: events.length,
      published: published.length,
      upcoming: published.filter((e) => e.startDate > now).length,
      confirmed: sum('confirmed'),
      cancelled: sum('cancelled'),
      ticketsUsed: sum('used'),
      newLast24h,
      occupancyPct: pct(taken, capacity),
    },
    events: rows,
  };
}

module.exports = { organizerReport };