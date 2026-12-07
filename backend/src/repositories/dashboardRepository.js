// Consultas de estadísticas con el Aggregation Framework de MongoDB (RF-08 y RF-09).
// Todas las cifras salen de consultas reales, no de valores guardados a mano.
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Reservation = require('../models/Reservation');
const User = require('../models/User');
const Ticket = require('../models/Ticket');
const Review = require('../models/Review');

const TZ = 'America/Costa_Rica';
const toId = (id) => new mongoose.Types.ObjectId(String(id));
const pct = (part, total) => (total ? Math.round((part / total) * 1000) / 10 : 0); // un decimal: 73.5

// Convierte [{ _id: 'A', count: 2 }, ...] en { A: 2, ... } con todas las claves en 0 por defecto
const countsToObject = (rows, keys) => Object.fromEntries(keys.map((k) => [k, rows.find((r) => r._id === k)?.count || 0]));

// Reservaciones confirmadas por día (últimos N días, en hora de Costa Rica)
function reservationsPerDay(match, days) {
  const since = new Date(Date.now() - days * 24 * 3600 * 1000);
  return Reservation.aggregate([
    { $match: { ...match, createdAt: { $gte: since } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, date: '$_id', count: 1 } },
  ]);
}

async function organizerStats(organizerId) {
  const now = new Date();
  const orgId = toId(organizerId);

  // UNA sola consulta con $facet: varias estadísticas sobre los eventos del organizador
  const [facets] = await Event.aggregate([
    { $match: { organizer: orgId } },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        active: [
          { $match: { status: 'PUBLISHED', endDate: { $gt: now } } },
          { $group: { _id: null, count: { $sum: 1 }, availableSpots: { $sum: '$availableSpots' } } },
        ],
        // Ocupación: solo eventos publicados (cancelados y borradores no cuentan)
        occupancy: [
          { $match: { status: 'PUBLISHED' } },
          { $group: { _id: null, capacity: { $sum: '$capacity' }, taken: { $sum: { $subtract: ['$capacity', '$availableSpots'] } } } },
        ],
        upcoming: [
          { $match: { status: 'PUBLISHED', startDate: { $gt: now } } },
          { $sort: { startDate: 1 } },
          { $limit: 5 },
          {
            $project: {
              _id: 0, id: { $toString: '$_id' }, title: 1, startDate: 1, capacity: 1, availableSpots: 1,
              occupancyPct: { $round: [{ $multiply: [{ $divide: [{ $subtract: ['$capacity', '$availableSpots'] }, '$capacity'] }, 100] }, 1] },
            },
          },
        ],
        rating: [
          { $match: { ratingCount: { $gt: 0 } } },
          { $group: { _id: null, sum: { $sum: { $multiply: ['$ratingAvg', '$ratingCount'] } }, count: { $sum: '$ratingCount' } } },
        ],
        ids: [{ $project: { _id: 1 } }],
      },
    },
  ]);

  const eventIds = facets.ids.map((e) => e._id);
  const [resByStatus, perDay, ticketsUsed] = await Promise.all([
    Reservation.aggregate([{ $match: { event: { $in: eventIds } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    reservationsPerDay({ event: { $in: eventIds }, status: 'CONFIRMED' }, 30),
    Ticket.countDocuments({ event: { $in: eventIds }, status: 'USED' }),
  ]);

  const byStatus = countsToObject(facets.byStatus, ['DRAFT', 'PUBLISHED', 'CANCELLED']);
  const occ = facets.occupancy[0] || { capacity: 0, taken: 0 };
  const rating = facets.rating[0];
  return {
    events: { total: eventIds.length, byStatus, active: facets.active[0]?.count || 0 },
    availableSpots: facets.active[0]?.availableSpots || 0,
    occupancy: { capacity: occ.capacity, taken: occ.taken, pct: pct(occ.taken, occ.capacity) },
    reservations: { ...countsToObject(resByStatus, ['CONFIRMED', 'CANCELLED']), perDayLast30: perDay, ticketsUsed },
    upcomingEvents: facets.upcoming,
    rating: { average: rating ? Math.round((rating.sum / rating.count) * 10) / 10 : 0, count: rating?.count || 0 },
  };
}

async function adminStats() {
  const [usersByRole, inactiveUsers, eventsByStatus, resByStatus, perDay, topEvents, byCategory, ticketsUsed, hiddenReviews] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    User.countDocuments({ isActive: false }),
    Event.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Reservation.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    reservationsPerDay({ status: 'CONFIRMED' }, 30),
    // Top 5 eventos por reservaciones confirmadas ($lookup = "join" con events)
    Reservation.aggregate([
      { $match: { status: 'CONFIRMED' } },
      { $group: { _id: '$event', reservations: { $sum: 1 } } },
      { $sort: { reservations: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'events', localField: '_id', foreignField: '_id', as: 'event' } },
      { $unwind: '$event' },
      { $project: { _id: 0, id: { $toString: '$_id' }, title: '$event.title', reservations: 1, capacity: '$event.capacity' } },
    ]),
    Event.aggregate([
      { $group: { _id: '$category', events: { $sum: 1 } } },
      { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'category' } },
      { $unwind: '$category' },
      { $project: { _id: 0, category: '$category.name', events: 1 } },
      { $sort: { events: -1 } },
    ]),
    Ticket.countDocuments({ status: 'USED' }),
    Review.countDocuments({ status: 'HIDDEN' }),
  ]);

  const roles = countsToObject(usersByRole, ['ATTENDEE', 'ORGANIZER', 'ADMIN']);
  return {
    users: { total: roles.ATTENDEE + roles.ORGANIZER + roles.ADMIN, byRole: roles, inactive: inactiveUsers },
    events: countsToObject(eventsByStatus, ['DRAFT', 'PUBLISHED', 'CANCELLED']),
    reservations: { ...countsToObject(resByStatus, ['CONFIRMED', 'CANCELLED']), perDayLast30: perDay, ticketsUsed },
    topEvents,
    eventsByCategory: byCategory,
    moderation: { hiddenReviews },
  };
}

module.exports = { organizerStats, adminStats };