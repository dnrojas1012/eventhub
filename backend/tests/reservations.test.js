// Pruebas de la Etapa 5: reservaciones
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Event = require('../src/models/Event');
const Reservation = require('../src/models/Reservation');
const tokenService = require('../src/services/tokenService');
const { outbox } = require('../src/services/mailService');

const HOUR = 3600 * 1000;
const at = (hours) => new Date(Date.now() + hours * HOUR);

let organizer; let otherOrganizer; let admin; let ana; let beto; let category;

async function makeUser(email, role, name = `Usuario ${role}`) {
  const user = await User.create({ name, email, role, emailVerified: true });
  return { user, auth: `Bearer ${tokenService.signAccessToken(user)}` };
}

// Crea el evento directo en la BD (las reglas de creación ya se probaron en la Etapa 4)
function makeEvent(overrides = {}) {
  return Event.create({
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
    ...overrides,
  });
}

const reserve = (who, eventId) => request(app).post('/api/reservations').set('Authorization', who.auth).send({ eventId });
const spots = async (eventId) => (await Event.findById(eventId)).availableSpots;

beforeAll(async () => {
  // El índice único parcial debe existir antes de probar duplicados simultáneos
  await Promise.all([Reservation.init(), Event.init(), User.init()]);
});

beforeEach(async () => {
  outbox.length = 0;
  organizer = await makeUser('org1@correo.com', 'ORGANIZER', 'Organizadora');
  otherOrganizer = await makeUser('org2@correo.com', 'ORGANIZER');
  admin = await makeUser('admin@correo.com', 'ADMIN');
  ana = await makeUser('ana@correo.com', 'ATTENDEE', 'Ana');
  beto = await makeUser('beto@correo.com', 'ATTENDEE', 'Beto');
  category = await Category.create({ name: 'Música' });
});

describe('Reservar', () => {
  test('reserva un espacio: 201, resta 1 espacio y envía el correo de confirmación', async () => {
    const ev = await makeEvent();
    const res = await reserve(ana, ev.id);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'CONFIRMED', event: { id: ev.id, title: 'Festival de jazz' }, user: { email: 'ana@correo.com' } });
    expect(await spots(ev.id)).toBe(9);
    expect(outbox.map((m) => m.subject)).toEqual(['EventHub: reservación confirmada - Festival de jazz']);
  });

  test('solo un ATTENDEE reserva (organizador 403, sin sesión 401)', async () => {
    const ev = await makeEvent();
    await reserve(organizer, ev.id).expect(403);
    await request(app).post('/api/reservations').send({ eventId: ev.id }).expect(401);
  });

  test('valida que el evento exista y esté publicado (borrador 404, inexistente 404, cancelado 409)', async () => {
    await reserve(ana, '0123456789abcdef01234567').expect(404);
    const draft = await makeEvent({ status: 'DRAFT' });
    await reserve(ana, draft.id).expect(404);
    const cancelled = await makeEvent({ status: 'CANCELLED' });
    const res = await reserve(ana, cancelled.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_CANCELLED');
  });

  test('no permite reservar un evento que ya finalizó (409 EVENT_FINISHED)', async () => {
    const past = await makeEvent({ startDate: at(-5), endDate: at(-2) });
    const res = await reserve(ana, past.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_FINISHED');
  });

  test('sin espacios responde 409 SOLD_OUT', async () => {
    const ev = await makeEvent({ capacity: 1, availableSpots: 1 });
    await reserve(ana, ev.id).expect(201);
    const res = await reserve(beto, ev.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SOLD_OUT');
  });

  test('una persona no puede tener dos reservaciones activas en el mismo evento', async () => {
    const ev = await makeEvent();
    await reserve(ana, ev.id).expect(201);
    const res = await reserve(ana, ev.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_RESERVED');
    expect(await spots(ev.id)).toBe(9); // el segundo intento NO se quedó con un espacio
  });
});

describe('Concurrencia (RF-05: sin sobreventa)', () => {
  test('1 espacio y 10 personas reservando AL MISMO TIEMPO: solo 1 lo consigue', async () => {
    const ev = await makeEvent({ capacity: 1, availableSpots: 1 });
    const people = await Promise.all(
      Array.from({ length: 10 }, (_, i) => makeUser(`persona${i}@correo.com`, 'ATTENDEE')),
    );

    // Las 10 peticiones salen a la vez (Promise.all no espera una para mandar la otra)
    const results = await Promise.all(people.map((p) => reserve(p, ev.id)));
    const statuses = results.map((r) => r.status);

    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(9);
    expect(await spots(ev.id)).toBe(0); // nunca negativo
    expect(await Reservation.countDocuments({ event: ev.id, status: 'CONFIRMED' })).toBe(1);
  });

  test('5 espacios y 12 personas a la vez: exactamente 5 reservaciones', async () => {
    const ev = await makeEvent({ capacity: 5, availableSpots: 5 });
    const people = await Promise.all(
      Array.from({ length: 12 }, (_, i) => makeUser(`p${i}@correo.com`, 'ATTENDEE')),
    );
    const results = await Promise.all(people.map((p) => reserve(p, ev.id)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(5);
    expect(await spots(ev.id)).toBe(0);
    expect(await Reservation.countDocuments({ event: ev.id, status: 'CONFIRMED' })).toBe(5);
  });

  test('la misma persona reservando 5 veces a la vez: 1 reservación y solo 1 espacio usado (la transacción devuelve los demás)', async () => {
    const ev = await makeEvent({ capacity: 10, availableSpots: 10 });
    const results = await Promise.all(Array.from({ length: 5 }, () => reserve(ana, ev.id)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await Reservation.countDocuments({ event: ev.id, user: ana.user.id })).toBe(1);
    expect(await spots(ev.id)).toBe(9);
  });
});

describe('Cancelar (regla: hasta 24 horas antes)', () => {
  test('cancela, devuelve el espacio, avisa por correo, y puede volver a reservar', async () => {
    const ev = await makeEvent();
    const { body } = await reserve(ana, ev.id);
    outbox.length = 0;
    const res = await request(app).post(`/api/reservations/${body.data.id}/cancel`).set('Authorization', ana.auth).send({ reason: 'No puedo asistir' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'CANCELLED', cancelledBy: 'ATTENDEE' });
    expect(await spots(ev.id)).toBe(10);
    expect(outbox[0].subject).toContain('reservación cancelada');

    await reserve(ana, ev.id).expect(201); // el índice parcial permite una nueva tras cancelar
  });

  test('a menos de 24 horas del inicio ya no se puede cancelar', async () => {
    const ev = await makeEvent({ startDate: at(12), endDate: at(15) });
    const { body } = await reserve(ana, ev.id);
    const res = await request(app).post(`/api/reservations/${body.data.id}/cancel`).set('Authorization', ana.auth).send({});
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CANCELLATION_WINDOW_CLOSED');
    expect(await spots(ev.id)).toBe(9);
  });

  test('no se cancela dos veces ni se cancela la reservación de otro (404)', async () => {
    const ev = await makeEvent();
    const { body } = await reserve(ana, ev.id);
    const url = `/api/reservations/${body.data.id}/cancel`;
    await request(app).post(url).set('Authorization', beto.auth).send({}).expect(404);
    await request(app).post(url).set('Authorization', ana.auth).send({}).expect(200);
    await request(app).post(url).set('Authorization', ana.auth).send({}).expect(409);
    expect(await spots(ev.id)).toBe(10); // se devolvió UNA sola vez
  });
});

describe('Cancelación del evento por el organizador', () => {
  test('cancela todas las reservaciones del evento y avisa a cada asistente', async () => {
    const ev = await makeEvent();
    await reserve(ana, ev.id).expect(201);
    await reserve(beto, ev.id).expect(201);
    outbox.length = 0;

    const res = await request(app).post(`/api/events/${ev.id}/cancel`).set('Authorization', organizer.auth).send({ reason: 'Pronóstico de tormenta' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'CANCELLED', cancelledReservations: 2 });

    const left = await Reservation.find({ event: ev.id });
    expect(left.every((r) => r.status === 'CANCELLED' && r.cancelledBy === 'ORGANIZER')).toBe(true);
    expect(outbox.map((m) => m.to).sort()).toEqual(['ana@correo.com', 'beto@correo.com']);
    expect(outbox[0].html).toContain('Pronóstico de tormenta');
  });
});

describe('Historial y consultas', () => {
  test('el asistente ve su historial (más reciente primero) y puede filtrar por estado', async () => {
    const ev1 = await makeEvent({ title: 'Primero' });
    const ev2 = await makeEvent({ title: 'Segundo' });
    const r1 = await reserve(ana, ev1.id);
    await reserve(ana, ev2.id);
    await reserve(beto, ev1.id); // de otra persona: no debe aparecer
    await request(app).post(`/api/reservations/${r1.body.data.id}/cancel`).set('Authorization', ana.auth).send({});

    const all = await request(app).get('/api/reservations/me').set('Authorization', ana.auth);
    expect(all.status).toBe(200);
    expect(all.body.meta.total).toBe(2);
    expect(all.body.data.map((r) => r.event.title)).toEqual(['Segundo', 'Primero']);

    const active = await request(app).get('/api/reservations/me?status=CONFIRMED').set('Authorization', ana.auth);
    expect(active.body.data.map((r) => r.event.title)).toEqual(['Segundo']);
  });

  test('el organizador del evento y el ADMIN ven quiénes reservaron; otro organizador 403', async () => {
    const ev = await makeEvent();
    await reserve(ana, ev.id);
    await reserve(beto, ev.id);
    const url = `/api/events/${ev.id}/reservations`;

    const mine = await request(app).get(url).set('Authorization', organizer.auth);
    expect(mine.status).toBe(200);
    expect(mine.body.meta.total).toBe(2);
    expect(mine.body.data[0].user).toEqual(expect.objectContaining({ name: expect.any(String), email: expect.any(String) }));
    expect(mine.body.data[0].user.passwordHash).toBeUndefined();

    await request(app).get(url).set('Authorization', admin.auth).expect(200);
    await request(app).get(url).set('Authorization', otherOrganizer.auth).expect(403);
    await request(app).get(url).set('Authorization', ana.auth).expect(403);
  });

  test('detalle de una reservación: la ve su dueño y el organizador; otro asistente recibe 404', async () => {
    const ev = await makeEvent();
    const { body } = await reserve(ana, ev.id);
    const url = `/api/reservations/${body.data.id}`;
    await request(app).get(url).set('Authorization', ana.auth).expect(200);
    await request(app).get(url).set('Authorization', organizer.auth).expect(200);
    await request(app).get(url).set('Authorization', beto.auth).expect(404);
  });
});