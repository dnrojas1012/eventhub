// Pruebas de la Etapa 6: entradas digitales con QR (RF-06).
// Lo más importante: una entrada NO se puede usar dos veces, ni siquiera escaneándola al mismo tiempo.
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Event = require('../src/models/Event');
const Ticket = require('../src/models/Ticket');
const Reservation = require('../src/models/Reservation');
const tokenService = require('../src/services/tokenService');

const HOUR = 3600 * 1000;
const at = (hours) => new Date(Date.now() + hours * HOUR);

let organizer; let otherOrganizer; let admin; let ana; let beto; let event;

async function makeUser(email, role, name = `Usuario ${role}`) {
  const user = await User.create({ name, email, role, emailVerified: true });
  return { user, auth: `Bearer ${tokenService.signAccessToken(user)}` };
}

const reserve = (who) => request(app).post('/api/reservations').set('Authorization', who.auth).send({ eventId: event.id });
const getTicket = (who, id) => request(app).get(`/api/tickets/${id}`).set('Authorization', who.auth);
const validateQr = (who, qr) => request(app).post('/api/tickets/validate').set('Authorization', who.auth).send({ qr });

// Reserva y devuelve la entrada vista por su dueño (con el QR)
async function reserveAndGetTicket(who) {
  const res = await reserve(who);
  expect(res.status).toBe(201);
  const ticket = await getTicket(who, res.body.data.ticket.id);
  return { reservationId: res.body.data.id, ticket: ticket.body.data };
}

beforeAll(async () => {
  await Promise.all([Ticket.init(), Reservation.init(), Event.init(), User.init()]);
});

beforeEach(async () => {
  organizer = await makeUser('org1@correo.com', 'ORGANIZER', 'Organizadora');
  otherOrganizer = await makeUser('org2@correo.com', 'ORGANIZER');
  admin = await makeUser('admin@correo.com', 'ADMIN');
  ana = await makeUser('ana@correo.com', 'ATTENDEE', 'Ana');
  beto = await makeUser('beto@correo.com', 'ATTENDEE', 'Beto');
  const category = await Category.create({ name: 'Música' });
  event = await Event.create({
    title: 'Festival de jazz',
    description: 'Música en vivo toda la noche.',
    category: category.id,
    organizer: organizer.user.id,
    location: { venue: 'Parque Central', city: 'Ciudad Quesada' },
    startDate: at(24 * 10),
    endDate: at(24 * 10 + 4),
    capacity: 10,
    availableSpots: 10,
    status: 'PUBLISHED',
    imageKey: 'events/x/foto.png',
  });
});

describe('Emisión de la entrada', () => {
  test('cada reservación genera UNA entrada VALID con código legible', async () => {
    const res = await reserve(ana);
    expect(res.status).toBe(201);
    expect(res.body.data.ticket.code).toMatch(/^EH-[A-HJ-NP-Z2-9]{8}$/);
    const tickets = await Ticket.find({ reservation: res.body.data.id });
    expect(tickets).toHaveLength(1);
    expect(tickets[0].status).toBe('VALID');
  });

  test('el dueño ve su entrada con evento, asistente, fecha y QR (imagen PNG)', async () => {
    const { ticket } = await reserveAndGetTicket(ana);
    expect(ticket).toMatchObject({
      status: 'VALID',
      event: { title: 'Festival de jazz' },
      user: { name: 'Ana', email: 'ana@correo.com' },
    });
    expect(ticket.createdAt).toEqual(expect.any(String));
    expect(ticket.qrPayload).toMatch(/^EH1\.[a-f0-9]{24}\.[A-Za-z0-9_-]+$/);
    expect(ticket.qrImage).toMatch(/^data:image\/png;base64,/);
  });

  test('el organizador ve la entrada sin el QR; otro asistente recibe 404', async () => {
    const { ticket } = await reserveAndGetTicket(ana);
    const byOrg = await getTicket(organizer, ticket.id);
    expect(byOrg.status).toBe(200);
    expect(byOrg.body.data.qrImage).toBeUndefined();
    await getTicket(beto, ticket.id).expect(404);
  });

  test('"mis entradas" lista solo las propias', async () => {
    await reserve(ana);
    await reserve(beto);
    const res = await request(app).get('/api/tickets/me').set('Authorization', ana.auth);
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(1);
    expect(res.body.data[0].event.title).toBe('Festival de jazz');
  });
});

describe('Validación en la entrada del evento', () => {
  test('el organizador valida: 200 y la entrada queda USED con hora y quién la validó', async () => {
    const { ticket } = await reserveAndGetTicket(ana);
    const res = await validateQr(organizer, ticket.qrPayload);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'USED', user: { name: 'Ana' }, validatedBy: organizer.user.id });
    expect(res.body.data.usedAt).toEqual(expect.any(String));
  });

  test('la misma entrada NO sirve dos veces (409 TICKET_ALREADY_USED)', async () => {
    const { ticket } = await reserveAndGetTicket(ana);
    await validateQr(organizer, ticket.qrPayload).expect(200);
    const again = await validateQr(organizer, ticket.qrPayload);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('TICKET_ALREADY_USED');
  });

  test('escaneada 5 veces AL MISMO TIEMPO (varios lectores): solo 1 validación pasa', async () => {
    const { ticket } = await reserveAndGetTicket(ana);
    const results = await Promise.all(Array.from({ length: 5 }, () => validateQr(organizer, ticket.qrPayload)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(4);
  });

  test('un QR alterado o inventado responde 400 INVALID_QR', async () => {
    const { ticket } = await reserveAndGetTicket(ana);
    const [prefix, id, sig] = ticket.qrPayload.split('.');
    const otherId = `${id.slice(0, -1)}${id.endsWith('a') ? 'b' : 'a'}`;
    for (const fake of [`${prefix}.${otherId}.${sig}`, `${prefix}.${id}.firmaFalsa123`, 'cualquier-texto-del-qr']) {
      const res = await validateQr(organizer, fake);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_QR');
    }
  });

  test('solo el organizador de ESE evento (o un ADMIN) valida: otro organizador 403, asistente 403', async () => {
    const { ticket } = await reserveAndGetTicket(ana);
    await validateQr(otherOrganizer, ticket.qrPayload).expect(403);
    await validateQr(ana, ticket.qrPayload).expect(403);
    await validateQr(admin, ticket.qrPayload).expect(200);
  });
});

describe('Entradas canceladas', () => {
  test('al cancelar la reservación, la entrada queda CANCELLED y ya no valida', async () => {
    const { reservationId, ticket } = await reserveAndGetTicket(ana);
    await request(app).post(`/api/reservations/${reservationId}/cancel`).set('Authorization', ana.auth).send({}).expect(200);

    const after = await getTicket(ana, ticket.id);
    expect(after.body.data.status).toBe('CANCELLED');
    expect(after.body.data.qrImage).toBeUndefined(); // ya no se muestra el QR

    const res = await validateQr(organizer, ticket.qrPayload);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('TICKET_CANCELLED');
  });

  test('al cancelar el evento, todas sus entradas quedan CANCELLED', async () => {
    const a = await reserveAndGetTicket(ana);
    await reserveAndGetTicket(beto);
    await request(app).post(`/api/events/${event.id}/cancel`).set('Authorization', organizer.auth).send({ reason: 'Pronóstico de tormenta' }).expect(200);

    const statuses = (await Ticket.find({ event: event.id })).map((t) => t.status);
    expect(statuses).toEqual(['CANCELLED', 'CANCELLED']);
    const res = await validateQr(organizer, a.ticket.qrPayload);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_CANCELLED');
  });
});