// Pruebas de la Etapa 7: comentarios y calificaciones (RF-07).
// Regla: solo califica quien asistió (tiene una entrada del evento validada = USED).
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Event = require('../src/models/Event');
const Reservation = require('../src/models/Reservation');
const Ticket = require('../src/models/Ticket');
const Review = require('../src/models/Review');
const tokenService = require('../src/services/tokenService');

const HOUR = 3600 * 1000;
let admin; let organizer; let ana; let beto; let carla; let event;

async function makeUser(email, role, name) {
  const user = await User.create({ name, email, role, emailVerified: true });
  return { user, auth: `Bearer ${tokenService.signAccessToken(user)}` };
}

// Crea reservación + entrada directo en la BD con el estado indicado (USED = asistió)
async function giveTicket(who, status) {
  const reservation = await Reservation.create({ event: event.id, user: who.user.id });
  await Ticket.create({ code: `EH-${who.user.id.slice(-8).toUpperCase()}`, reservation: reservation.id, event: event.id, user: who.user.id, status });
}

const postReview = (who, body, eventId = event.id) => request(app).post(`/api/events/${eventId}/reviews`).set('Authorization', who.auth).send(body);
const eventRating = async () => {
  const ev = await Event.findById(event.id);
  return { avg: ev.ratingAvg, count: ev.ratingCount };
};

beforeAll(async () => {
  await Promise.all([Review.init(), Ticket.init(), Reservation.init(), User.init()]);
});

beforeEach(async () => {
  admin = await makeUser('admin@correo.com', 'ADMIN', 'Admin');
  organizer = await makeUser('org@correo.com', 'ORGANIZER', 'Organizadora');
  ana = await makeUser('ana@correo.com', 'ATTENDEE', 'Ana');
  beto = await makeUser('beto@correo.com', 'ATTENDEE', 'Beto');
  carla = await makeUser('carla@correo.com', 'ATTENDEE', 'Carla');
  const category = await Category.create({ name: 'Música' });
  event = await Event.create({
    title: 'Festival de jazz',
    description: 'Música en vivo toda la noche.',
    category: category.id,
    organizer: organizer.user.id,
    location: { venue: 'Parque Central', city: 'Ciudad Quesada' },
    startDate: new Date(Date.now() - 3 * HOUR),
    endDate: new Date(Date.now() + HOUR),
    capacity: 10,
    availableSpots: 7,
    status: 'PUBLISHED',
  });
  await giveTicket(ana, 'USED'); // asistió
  await giveTicket(beto, 'USED'); // asistió
  await giveTicket(carla, 'VALID'); // reservó pero NO entró
});

describe('Quién puede calificar', () => {
  test('quien asistió califica y comenta: 201 y se actualiza el promedio', async () => {
    const res = await postReview(ana, { rating: 5, comment: '¡Excelente!' });
    expect(res.status).toBe(201);
    expect(res.body.data.review).toMatchObject({ rating: 5, comment: '¡Excelente!', status: 'VISIBLE', user: { name: 'Ana' } });
    expect(res.body.data.summary).toEqual({ average: 5, count: 1 });
  });

  test('quien reservó pero NO asistió (entrada sin validar) recibe 403 NOT_ATTENDED', async () => {
    const res = await postReview(carla, { rating: 4 });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NOT_ATTENDED');
  });

  test('sin reservación 403; organizador y sin sesión no pueden (403 / 401)', async () => {
    const nobody = await makeUser('nadie@correo.com', 'ATTENDEE', 'Nadie');
    await postReview(nobody, { rating: 3 }).expect(403);
    await postReview(organizer, { rating: 5 }).expect(403);
    await request(app).post(`/api/events/${event.id}/reviews`).send({ rating: 5 }).expect(401);
  });

  test('una sola reseña por persona y evento (409 ALREADY_REVIEWED)', async () => {
    await postReview(ana, { rating: 5 }).expect(201);
    const res = await postReview(ana, { rating: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_REVIEWED');
  });

  test('valida la calificación: entero de 1 a 5 (400)', async () => {
    await postReview(ana, { rating: 6 }).expect(400);
    await postReview(ana, { rating: 0 }).expect(400);
    await postReview(ana, { rating: 4.5 }).expect(400);
    await postReview(ana, {}).expect(400);
  });
});

describe('Promedio y consulta', () => {
  test('el promedio se calcula con un decimal y aparece en el listado público', async () => {
    await postReview(ana, { rating: 5, comment: 'Muy bueno' }).expect(201);
    await postReview(beto, { rating: 4 }).expect(201);
    expect(await eventRating()).toEqual({ avg: 4.5, count: 2 });

    const res = await request(app).get(`/api/events/${event.id}/reviews`);
    expect(res.status).toBe(200);
    expect(res.body.summary).toEqual({ average: 4.5, count: 2 });
    expect(res.body.meta.total).toBe(2);
    expect(res.body.data[0].user).toEqual(expect.objectContaining({ name: expect.any(String) }));
    expect(res.body.data[0].user.email).toBeUndefined(); // en público no se muestra el correo
  });
});

describe('Editar y borrar las propias', () => {
  test('el autor edita su reseña y el promedio se recalcula', async () => {
    const { body } = await postReview(ana, { rating: 2, comment: 'Regular' });
    const res = await request(app).patch(`/api/reviews/${body.data.review.id}`).set('Authorization', ana.auth).send({ rating: 4, comment: 'Mejor de lo que pensé' });
    expect(res.status).toBe(200);
    expect(res.body.data.review).toMatchObject({ rating: 4, comment: 'Mejor de lo que pensé' });
    expect(await eventRating()).toEqual({ avg: 4, count: 1 });
  });

  test('nadie edita ni borra la reseña de otro (404)', async () => {
    const { body } = await postReview(ana, { rating: 5 });
    const url = `/api/reviews/${body.data.review.id}`;
    await request(app).patch(url).set('Authorization', beto.auth).send({ rating: 1 }).expect(404);
    await request(app).delete(url).set('Authorization', beto.auth).expect(404);
  });

  test('el autor borra la suya (204) y el promedio vuelve a 0', async () => {
    const { body } = await postReview(ana, { rating: 5 });
    await request(app).delete(`/api/reviews/${body.data.review.id}`).set('Authorization', ana.auth).expect(204);
    expect(await eventRating()).toEqual({ avg: 0, count: 0 });
  });
});

describe('Moderación (ADMIN)', () => {
  test('el ADMIN oculta una reseña: desaparece del listado público y no cuenta en el promedio', async () => {
    const a = await postReview(ana, { rating: 1, comment: 'Comentario ofensivo' });
    await postReview(beto, { rating: 5 });

    const res = await request(app).patch(`/api/reviews/${a.body.data.review.id}/moderation`).set('Authorization', admin.auth)
      .send({ hidden: true, reason: 'Lenguaje ofensivo' });
    expect(res.status).toBe(200);
    expect(res.body.data.review).toMatchObject({ status: 'HIDDEN', moderationReason: 'Lenguaje ofensivo' });
    expect(res.body.data.summary).toEqual({ average: 5, count: 1 });

    const pub = await request(app).get(`/api/events/${event.id}/reviews`);
    expect(pub.body.meta.total).toBe(1);
    const asAdmin = await request(app).get(`/api/events/${event.id}/reviews?includeHidden=true`).set('Authorization', admin.auth);
    expect(asAdmin.body.meta.total).toBe(2);

    // El autor ya no puede editar una reseña ocultada
    await request(app).patch(`/api/reviews/${a.body.data.review.id}`).set('Authorization', ana.auth).send({ rating: 5 }).expect(409);
  });

  test('solo el ADMIN modera (organizador y asistente 403); el ADMIN puede borrar', async () => {
    const { body } = await postReview(ana, { rating: 3 });
    const url = `/api/reviews/${body.data.review.id}`;
    await request(app).patch(`${url}/moderation`).set('Authorization', organizer.auth).send({ hidden: true, reason: 'No me gusta' }).expect(403);
    await request(app).patch(`${url}/moderation`).set('Authorization', beto.auth).send({ hidden: true, reason: 'No me gusta' }).expect(403);
    await request(app).delete(url).set('Authorization', admin.auth).expect(204);
  });
});