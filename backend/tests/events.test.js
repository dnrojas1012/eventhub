// Pruebas de la Etapa 4: categorías y eventos
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Event = require('../src/models/Event');
const tokenService = require('../src/services/tokenService');

// Imagen PNG mínima válida (1x1 píxel) y un archivo que NO es imagen
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const NOT_IMAGE = Buffer.from('esto es un archivo de texto, no una imagen');

const DAY = 24 * 60 * 60 * 1000;
const inDays = (d, hours = 0) => new Date(Date.now() + d * DAY + hours * 3600 * 1000).toISOString();

let admin; let organizer; let otherOrganizer; let attendee; let category;

async function makeUser(email, role) {
  const user = await User.create({ name: `Usuario ${role}`, email, role, emailVerified: true });
  return { user, auth: `Bearer ${tokenService.signAccessToken(user)}` };
}

const eventBody = (overrides = {}) => ({
  title: 'Concierto de fin de año',
  description: 'Concierto al aire libre con bandas locales.',
  category: category.id,
  location: { venue: 'Parque Central', address: 'Frente a la iglesia', city: 'Ciudad Quesada' },
  startDate: inDays(10),
  endDate: inDays(10, 3),
  capacity: 50,
  price: 0,
  ...overrides,
});

async function createEvent(owner = organizer, overrides = {}) {
  const res = await request(app).post('/api/events').set('Authorization', owner.auth).send(eventBody(overrides));
  expect(res.status).toBe(201);
  return res.body.data;
}

async function createPublished(owner = organizer, overrides = {}) {
  const ev = await createEvent(owner, overrides);
  await request(app).put(`/api/events/${ev.id}/image`).set('Authorization', owner.auth).attach('image', PNG, 'foto.png').expect(200);
  const res = await request(app).post(`/api/events/${ev.id}/publish`).set('Authorization', owner.auth);
  expect(res.status).toBe(200);
  return res.body.data;
}

beforeAll(async () => {
  // Asegura que los índices únicos existan antes de probar duplicados
  await Promise.all([Category.init(), Event.init(), User.init()]);
});

beforeEach(async () => {
  admin = await makeUser('admin@correo.com', 'ADMIN');
  organizer = await makeUser('org1@correo.com', 'ORGANIZER');
  otherOrganizer = await makeUser('org2@correo.com', 'ORGANIZER');
  attendee = await makeUser('asistente@correo.com', 'ATTENDEE');
  category = await Category.create({ name: 'Música', description: 'Conciertos y festivales' });
});

describe('Categorías', () => {
  test('cualquiera lista las categorías activas; las inactivas solo las ve el ADMIN si las pide', async () => {
    await Category.create({ name: 'Antigua', isActive: false });
    const pub = await request(app).get('/api/categories');
    expect(pub.status).toBe(200);
    expect(pub.body.data.map((c) => c.name)).toEqual(['Música']);

    const all = await request(app).get('/api/categories?includeInactive=true').set('Authorization', admin.auth);
    expect(all.body.data).toHaveLength(2);
    const notAdmin = await request(app).get('/api/categories?includeInactive=true').set('Authorization', organizer.auth);
    expect(notAdmin.body.data).toHaveLength(1);
  });

  test('solo el ADMIN crea categorías (401 sin sesión, 403 otros roles)', async () => {
    const body = { name: 'Tecnología' };
    await request(app).post('/api/categories').send(body).expect(401);
    await request(app).post('/api/categories').set('Authorization', organizer.auth).send(body).expect(403);
    await request(app).post('/api/categories').set('Authorization', attendee.auth).send(body).expect(403);
    const res = await request(app).post('/api/categories').set('Authorization', admin.auth).send(body);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Tecnología', isActive: true });
  });

  test('el nombre es único sin importar mayúsculas ni tildes ("musica" = "Música")', async () => {
    const res = await request(app).post('/api/categories').set('Authorization', admin.auth).send({ name: 'musica' });
    expect(res.status).toBe(409);
  });

  test('no se borra una categoría con eventos (409); una sin eventos sí (204)', async () => {
    await createEvent();
    await request(app).delete(`/api/categories/${category.id}`).set('Authorization', admin.auth).expect(409);
    const empty = await Category.create({ name: 'Deportes' });
    await request(app).delete(`/api/categories/${empty.id}`).set('Authorization', admin.auth).expect(204);
  });
});

describe('Crear eventos', () => {
  test('un ORGANIZER crea un evento: queda en borrador, con todos los espacios libres y él como organizador', async () => {
    const ev = await createEvent();
    expect(ev).toMatchObject({
      status: 'DRAFT', capacity: 50, availableSpots: 50, price: 0, imageUrl: null, isFinished: false,
    });
    expect(ev.organizer).toMatchObject({ id: organizer.user.id, name: organizer.user.name });
    expect(ev.category).toMatchObject({ name: 'Música' });
  });

  test('un ATTENDEE no puede crear eventos (403) y sin sesión 401', async () => {
    await request(app).post('/api/events').set('Authorization', attendee.auth).send(eventBody()).expect(403);
    await request(app).post('/api/events').send(eventBody()).expect(401);
  });

  test('valida fechas: fin antes del inicio, inicio en el pasado y formato inválido (400)', async () => {
    const send = (o) => request(app).post('/api/events').set('Authorization', organizer.auth).send(eventBody(o));
    await send({ endDate: inDays(9) }).expect(400);
    await send({ startDate: inDays(-1), endDate: inDays(1) }).expect(400);
    await send({ startDate: 'mañana' }).expect(400);
  });

  test('rechaza una categoría inactiva y campos obligatorios faltantes (400)', async () => {
    const off = await Category.create({ name: 'Cerrada', isActive: false });
    await request(app).post('/api/events').set('Authorization', organizer.auth).send(eventBody({ category: off.id })).expect(400);
    const res = await request(app).post('/api/events').set('Authorization', organizer.auth).send({ title: 'X' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.length).toBeGreaterThan(3);
  });
});

describe('Imagen y publicación', () => {
  test('no se puede publicar sin imagen', async () => {
    const ev = await createEvent();
    const res = await request(app).post(`/api/events/${ev.id}/publish`).set('Authorization', organizer.auth);
    expect(res.status).toBe(400);
  });

  test('rechaza archivos que no son imagen (aunque se llamen .png) y sin archivo', async () => {
    const ev = await createEvent();
    const bad = await request(app).put(`/api/events/${ev.id}/image`).set('Authorization', organizer.auth).attach('image', NOT_IMAGE, 'falsa.png');
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_FILE_TYPE');
    await request(app).put(`/api/events/${ev.id}/image`).set('Authorization', organizer.auth).expect(400);
  });

  test('rechaza imágenes de más de 2 MB', async () => {
    const ev = await createEvent();
    const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]);
    const res = await request(app).put(`/api/events/${ev.id}/image`).set('Authorization', organizer.auth).attach('image', big, 'grande.png');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
  });

  test('sube la imagen (URL firmada), publica, y no permite publicar dos veces', async () => {
    const ev = await createEvent();
    const img = await request(app).put(`/api/events/${ev.id}/image`).set('Authorization', organizer.auth).attach('image', PNG, 'foto.png');
    expect(img.status).toBe(200);
    expect(img.body.data.imageUrl).toMatch(new RegExp(`events/${ev.id}/[a-f0-9]{16}\\.png`));
    expect(img.body.data.imageKey).toBeUndefined(); // la clave interna no se expone

    const pub = await request(app).post(`/api/events/${ev.id}/publish`).set('Authorization', organizer.auth);
    expect(pub.status).toBe(200);
    expect(pub.body.data.status).toBe('PUBLISHED');
    await request(app).post(`/api/events/${ev.id}/publish`).set('Authorization', organizer.auth).expect(409);
  });
});

describe('Propiedad: solo el organizador del evento (o un ADMIN) lo modifica', () => {
  test('otro ORGANIZER recibe 403 al editar, subir imagen, publicar o cancelar', async () => {
    const ev = await createEvent();
    const as = otherOrganizer.auth;
    await request(app).patch(`/api/events/${ev.id}`).set('Authorization', as).send({ title: 'Hackeado' }).expect(403);
    await request(app).put(`/api/events/${ev.id}/image`).set('Authorization', as).attach('image', PNG, 'x.png').expect(403);
    await request(app).post(`/api/events/${ev.id}/publish`).set('Authorization', as).expect(403);
    await request(app).post(`/api/events/${ev.id}/cancel`).set('Authorization', as).send({ reason: 'Porque sí' }).expect(403);
    const still = await Event.findById(ev.id);
    expect(still.title).toBe('Concierto de fin de año');
  });

  test('el dueño y el ADMIN sí pueden editar', async () => {
    const ev = await createEvent();
    const own = await request(app).patch(`/api/events/${ev.id}`).set('Authorization', organizer.auth)
      .send({ title: 'Concierto navideño', location: { city: 'Florencia' } });
    expect(own.status).toBe(200);
    expect(own.body.data.title).toBe('Concierto navideño');
    expect(own.body.data.location).toMatchObject({ venue: 'Parque Central', city: 'Florencia' }); // venue se conserva

    const byAdmin = await request(app).patch(`/api/events/${ev.id}`).set('Authorization', admin.auth).send({ price: 5000 });
    expect(byAdmin.status).toBe(200);
    expect(byAdmin.body.data.price).toBe(5000);
  });
});

describe('Capacidad', () => {
  test('al cambiar la capacidad se ajustan los espacios disponibles y nunca baja de lo reservado', async () => {
    const ev = await createEvent();
    await Event.updateOne({ _id: ev.id }, { $inc: { availableSpots: -30 } }); // simula 30 reservaciones (Etapa 5)

    const tooLow = await request(app).patch(`/api/events/${ev.id}`).set('Authorization', organizer.auth).send({ capacity: 20 });
    expect(tooLow.status).toBe(409);

    const ok = await request(app).patch(`/api/events/${ev.id}`).set('Authorization', organizer.auth).send({ capacity: 40 });
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ capacity: 40, availableSpots: 10 });
  });
});

describe('Cancelación', () => {
  test('exige motivo, cancela, y después no se puede editar ni volver a cancelar', async () => {
    const ev = await createPublished();
    await request(app).post(`/api/events/${ev.id}/cancel`).set('Authorization', organizer.auth).send({}).expect(400);

    const res = await request(app).post(`/api/events/${ev.id}/cancel`).set('Authorization', organizer.auth).send({ reason: 'Pronóstico de tormenta' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'CANCELLED', cancelReason: 'Pronóstico de tormenta' });

    await request(app).patch(`/api/events/${ev.id}`).set('Authorization', organizer.auth).send({ title: 'Otro título' }).expect(409);
    await request(app).post(`/api/events/${ev.id}/cancel`).set('Authorization', organizer.auth).send({ reason: 'Otra vez' }).expect(409);
  });
});

describe('Visibilidad', () => {
  test('un borrador no aparece en el catálogo y solo lo ven su organizador y el ADMIN', async () => {
    const ev = await createEvent();
    const list = await request(app).get('/api/events');
    expect(list.body.meta.total).toBe(0);
    await request(app).get(`/api/events/${ev.id}`).expect(404);
    await request(app).get(`/api/events/${ev.id}`).set('Authorization', otherOrganizer.auth).expect(404);
    await request(app).get(`/api/events/${ev.id}`).set('Authorization', organizer.auth).expect(200);
    await request(app).get(`/api/events/${ev.id}`).set('Authorization', admin.auth).expect(200);
  });

  test('un evento publicado lo ve cualquiera, sin sesión', async () => {
    const ev = await createPublished();
    const res = await request(app).get(`/api/events/${ev.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.imageUrl).toEqual(expect.any(String));
  });

  test('id con formato inválido responde 400 y uno inexistente 404', async () => {
    await request(app).get('/api/events/123').expect(400);
    await request(app).get('/api/events/0123456789abcdef01234567').expect(404);
  });

  test('/events/manage: el ORGANIZER ve solo los suyos (con borradores); el ADMIN ve todos', async () => {
    await createEvent(organizer);
    await createPublished(organizer, { title: 'Feria tecnológica' });
    await createEvent(otherOrganizer, { title: 'Evento ajeno' });

    const mine = await request(app).get('/api/events/manage').set('Authorization', organizer.auth);
    expect(mine.body.meta.total).toBe(2);
    const drafts = await request(app).get('/api/events/manage?status=DRAFT').set('Authorization', organizer.auth);
    expect(drafts.body.meta.total).toBe(1);
    const all = await request(app).get('/api/events/manage').set('Authorization', admin.auth);
    expect(all.body.meta.total).toBe(3);
    await request(app).get('/api/events/manage').set('Authorization', attendee.auth).expect(403);
  });
});

describe('Búsqueda, filtros y paginación del catálogo', () => {
  beforeEach(async () => {
    const tech = await Category.create({ name: 'Tecnología' });
    const base = { organizer: organizer.user.id, status: 'PUBLISHED', imageKey: 'events/x/y.png', location: { venue: 'UTN', city: 'Ciudad Quesada' } };
    await Event.create([
      { ...base, title: 'Taller de Node.js', description: 'Aprenda Express y MongoDB.', category: tech.id, startDate: inDays(5), endDate: inDays(5, 2), capacity: 30, availableSpots: 30, price: 0 },
      { ...base, title: 'Conferencia de IA', description: 'Inteligencia artificial aplicada.', category: tech.id, startDate: inDays(20), endDate: inDays(20, 4), capacity: 100, availableSpots: 100, price: 10000, location: { venue: 'Teatro', city: 'Florencia' } },
      { ...base, title: 'Festival de jazz', description: 'Música en vivo toda la noche.', category: category.id, startDate: inDays(12), endDate: inDays(12, 5), capacity: 200, availableSpots: 200, price: 5000 },
      { ...base, title: 'Concierto pasado', description: 'Este evento ya terminó hace días.', category: category.id, startDate: inDays(-10), endDate: inDays(-10, 2), capacity: 10, availableSpots: 10, price: 0 },
    ]);
  });

  const titles = (res) => res.body.data.map((e) => e.title);

  test('por defecto muestra solo los próximos, ordenados por fecha', async () => {
    const res = await request(app).get('/api/events');
    expect(titles(res)).toEqual(['Taller de Node.js', 'Festival de jazz', 'Conferencia de IA']);
    const withPast = await request(app).get('/api/events?includePast=true');
    expect(withPast.body.meta.total).toBe(4);
  });

  test('busca por texto sin distinguir mayúsculas (título, descripción o lugar)', async () => {
    expect(titles(await request(app).get('/api/events?search=express'))).toEqual(['Taller de Node.js']);
    expect(titles(await request(app).get('/api/events?search=TEATRO'))).toEqual(['Conferencia de IA']);
  });

  test('filtra por categoría, ciudad, gratuitos, precio máximo y rango de fechas', async () => {
    expect(titles(await request(app).get(`/api/events?category=${category.id}`))).toEqual(['Festival de jazz']);
    expect(titles(await request(app).get('/api/events?city=florencia'))).toEqual(['Conferencia de IA']);
    expect(titles(await request(app).get('/api/events?free=true'))).toEqual(['Taller de Node.js']);
    expect(titles(await request(app).get('/api/events?maxPrice=5000'))).toEqual(['Taller de Node.js', 'Festival de jazz']);
    const range = await request(app).get(`/api/events?from=${encodeURIComponent(inDays(10))}&to=${encodeURIComponent(inDays(15))}`);
    expect(titles(range)).toEqual(['Festival de jazz']);
  });

  test('pagina y ordena por precio', async () => {
    const res = await request(app).get('/api/events?limit=2&page=2&sort=-price');
    expect(res.body.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect(titles(res)).toEqual(['Taller de Node.js']);
  });
});