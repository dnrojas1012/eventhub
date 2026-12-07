// Pruebas de la Etapa 8: dashboards (RF-08 y RF-09).
// Se arma un escenario con números CONOCIDOS y se comprueba que el aggregate da exactamente eso.
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Event = require('../src/models/Event');
const Reservation = require('../src/models/Reservation');
const tokenService = require('../src/services/tokenService');

const DAY = 24 * 3600 * 1000;
const at = (days) => new Date(Date.now() + days * DAY);
const todayCR = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Costa_Rica' }); // AAAA-MM-DD

let admin; let org1; let org2; let attendees; let E1; let E6;

async function makeUser(email, role) {
  const user = await User.create({ name: `Usuario ${email}`, email, role, emailVerified: true });
  return { user, auth: `Bearer ${tokenService.signAccessToken(user)}` };
}

beforeEach(async () => {
  admin = await makeUser('admin@correo.com', 'ADMIN');
  org1 = await makeUser('org1@correo.com', 'ORGANIZER');
  org2 = await makeUser('org2@correo.com', 'ORGANIZER');
  attendees = await Promise.all([1, 2, 3, 4, 5].map((i) => makeUser(`a${i}@correo.com`, 'ATTENDEE')));
  const music = await Category.create({ name: 'Música' });
  const tech = await Category.create({ name: 'Tecnología' });

  const base = (o) => ({
    description: 'Descripción del evento de prueba.', category: music.id, organizer: org1.user.id,
    location: { venue: 'UTN', city: 'Ciudad Quesada' }, price: 0, ...o,
  });
  // Eventos de org1 (5) y de org2 (1)
  [E1] = await Event.create([base({ title: 'E1 próximo', status: 'PUBLISHED', startDate: at(5), endDate: at(5.1), capacity: 10, availableSpots: 6, ratingAvg: 4.5, ratingCount: 2 })]);
  await Event.create([
    base({ title: 'E2 próximo', status: 'PUBLISHED', startDate: at(10), endDate: at(10.1), capacity: 20, availableSpots: 20, ratingAvg: 3, ratingCount: 1 }),
    base({ title: 'E3 finalizado', status: 'PUBLISHED', startDate: at(-3), endDate: at(-2.9), capacity: 10, availableSpots: 0 }),
    base({ title: 'E4 borrador', status: 'DRAFT', startDate: at(20), endDate: at(20.1), capacity: 50, availableSpots: 50 }),
    base({ title: 'E5 cancelado', status: 'CANCELLED', startDate: at(15), endDate: at(15.1), capacity: 30, availableSpots: 25 }),
  ]);
  [E6] = await Event.create([base({ title: 'E6 de otro', organizer: org2.user.id, category: tech.id, status: 'PUBLISHED', startDate: at(7), endDate: at(7.1), capacity: 100, availableSpots: 98 })]);

  // Reservaciones: E1 = 4 confirmadas + 1 cancelada; E6 = 2 confirmadas
  await Reservation.create([
    ...attendees.slice(0, 4).map((a) => ({ event: E1.id, user: a.user.id })),
    { event: E1.id, user: attendees[4].user.id, status: 'CANCELLED' },
    { event: E6.id, user: attendees[0].user.id },
    { event: E6.id, user: attendees[1].user.id },
  ]);
});

describe('Dashboard del organizador (RF-08)', () => {
  test('muestra sus números exactos y no mezcla eventos de otros organizadores', async () => {
    const res = await request(app).get('/api/dashboard/organizer').set('Authorization', org1.auth);
    expect(res.status).toBe(200);
    const d = res.body.data;

    expect(d.events).toEqual({ total: 5, byStatus: { DRAFT: 1, PUBLISHED: 3, CANCELLED: 1 }, active: 2 });
    expect(d.availableSpots).toBe(26); // E1 (6) + E2 (20): solo los activos
    expect(d.occupancy).toEqual({ capacity: 40, taken: 14, pct: 35 }); // publicados: (4 + 0 + 10) / 40
    expect(d.reservations).toMatchObject({ CONFIRMED: 4, CANCELLED: 1, ticketsUsed: 0 });
    expect(d.reservations.perDayLast30).toEqual([{ date: todayCR(), count: 4 }]);
    expect(d.upcomingEvents.map((e) => [e.title, e.occupancyPct])).toEqual([['E1 próximo', 40], ['E2 próximo', 0]]);
    expect(d.rating).toEqual({ average: 4, count: 3 }); // (4.5*2 + 3*1) / 3
  });

  test('el ADMIN puede ver el dashboard de un organizador específico', async () => {
    const res = await request(app).get(`/api/dashboard/organizer?organizerId=${org2.user.id}`).set('Authorization', admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.events.total).toBe(1);
    expect(res.body.data.reservations.CONFIRMED).toBe(2);
  });

  test('un organizador NO puede ver el de otro: ?organizerId se ignora y ve el suyo', async () => {
    const res = await request(app).get(`/api/dashboard/organizer?organizerId=${org2.user.id}`).set('Authorization', org1.auth);
    expect(res.body.data.events.total).toBe(5);
  });

  test('un ATTENDEE no tiene dashboard de organizador (403)', async () => {
    await request(app).get('/api/dashboard/organizer').set('Authorization', attendees[0].auth).expect(403);
  });
});

describe('Dashboard administrativo (RF-09)', () => {
  test('estadísticas generales del sistema', async () => {
    const res = await request(app).get('/api/dashboard/admin').set('Authorization', admin.auth);
    expect(res.status).toBe(200);
    const d = res.body.data;

    expect(d.users).toEqual({ total: 8, byRole: { ATTENDEE: 5, ORGANIZER: 2, ADMIN: 1 }, inactive: 0 });
    expect(d.events).toEqual({ DRAFT: 1, PUBLISHED: 4, CANCELLED: 1 });
    expect(d.reservations).toMatchObject({ CONFIRMED: 6, CANCELLED: 1 });
    expect(d.topEvents.map((e) => [e.title, e.reservations])).toEqual([['E1 próximo', 4], ['E6 de otro', 2]]);
    expect(d.eventsByCategory).toEqual([{ category: 'Música', events: 5 }, { category: 'Tecnología', events: 1 }]);
    expect(d.moderation).toEqual({ hiddenReviews: 0 });
  });

  test('solo el ADMIN (organizador y asistente 403)', async () => {
    await request(app).get('/api/dashboard/admin').set('Authorization', org1.auth).expect(403);
    await request(app).get('/api/dashboard/admin').set('Authorization', attendees[0].auth).expect(403);
  });

  test('el ADMIN consulta todas las reservaciones con filtros', async () => {
    const all = await request(app).get('/api/reservations').set('Authorization', admin.auth);
    expect(all.status).toBe(200);
    expect(all.body.meta.total).toBe(7);
    const filtered = await request(app).get(`/api/reservations?event=${E6.id}&status=CONFIRMED`).set('Authorization', admin.auth);
    expect(filtered.body.meta.total).toBe(2);
    await request(app).get('/api/reservations').set('Authorization', org1.auth).expect(403);
  });
});