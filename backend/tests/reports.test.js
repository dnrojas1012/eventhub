// Pruebas de la Etapa 9: el backend pide el reporte PDF a la función serverless (RC-02).
// No se llama a AWS: se reemplaza fetch por uno falso (jest.spyOn) para revisar QUÉ se envía
// y cómo responde el backend si la función contesta bien, contesta mal o no contesta.
const request = require('supertest');
const app = require('../src/app');
const env = require('../src/config/env');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Event = require('../src/models/Event');
const tokenService = require('../src/services/tokenService');

const FAKE_URL = 'https://fake.execute-api.us-east-2.amazonaws.com/reports';
const FAKE_KEY = 'clave-interna-de-prueba';
let admin; let org1; let org2; let ana; let fetchSpy;

async function makeUser(email, role) {
  const user = await User.create({ name: `Usuario ${role}`, email, role, emailVerified: true });
  return { user, auth: `Bearer ${tokenService.signAccessToken(user)}` };
}

// Respuesta falsa de la función serverless
const lambdaReply = (status, body) => fetchSpy.mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const sentBody = () => JSON.parse(fetchSpy.mock.calls[0][1].body);
const askReport = (who, body) => request(app).post('/api/reports/organizer').set('Authorization', who.auth).send(body);

beforeEach(async () => {
  env.REPORTS_API_URL = FAKE_URL;
  env.REPORTS_API_KEY = FAKE_KEY;
  fetchSpy = jest.spyOn(global, 'fetch');
  admin = await makeUser('admin@correo.com', 'ADMIN');
  org1 = await makeUser('org1@correo.com', 'ORGANIZER');
  org2 = await makeUser('org2@correo.com', 'ORGANIZER');
  ana = await makeUser('ana@correo.com', 'ATTENDEE');
});

afterEach(() => {
  fetchSpy.mockRestore();
});

describe('Reporte PDF del organizador (backend -> API Gateway -> Lambda)', () => {
  test('el organizador pide su reporte: 201 con el enlace, y el backend manda la clave interna y SU id', async () => {
    lambdaReply(201, { key: 'reports/organizers/x/report-1.pdf', url: 'https://s3.local/report-1.pdf?firma=1', expiresInSeconds: 3600, summary: { events: 2 } });
    const res = await askReport(org1);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ organizerId: org1.user.id, url: 'https://s3.local/report-1.pdf?firma=1', expiresInSeconds: 3600, summary: { events: 2 } });

    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe(FAKE_URL);
    expect(options.method).toBe('POST');
    expect(options.headers['x-api-key']).toBe(FAKE_KEY);
    expect(sentBody()).toEqual({ organizerId: org1.user.id, requestedBy: org1.user.id });
  });

  test('un organizador NO puede pedir el reporte de otro: organizerId se ignora', async () => {
    lambdaReply(201, { key: 'k', url: 'u', expiresInSeconds: 3600 });
    await askReport(org1, { organizerId: org2.user.id }).expect(201);
    expect(sentBody().organizerId).toBe(org1.user.id);
  });

  test('el ADMIN pide el reporte de un organizador específico', async () => {
    lambdaReply(201, { key: 'k', url: 'u', expiresInSeconds: 3600 });
    await askReport(admin, { organizerId: org2.user.id }).expect(201);
    expect(sentBody().organizerId).toBe(org2.user.id);
  });

  test('ATTENDEE 403, sin sesión 401, id mal formado 400 (y no se llama a la función)', async () => {
    await askReport(ana).expect(403);
    await request(app).post('/api/reports/organizer').send({}).expect(401);
    await askReport(admin, { organizerId: 'no-es-un-id' }).expect(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('si la función responde con error: 502 REPORT_SERVICE_ERROR; si no responde: 502 REPORT_SERVICE_UNAVAILABLE', async () => {
    const spyLog = jest.spyOn(console, 'error').mockImplementation(() => {});
    lambdaReply(500, { error: 'Error interno' });
    const bad = await askReport(org1);
    expect(bad.status).toBe(502);
    expect(bad.body.error.code).toBe('REPORT_SERVICE_ERROR');

    fetchSpy.mockRejectedValue(new Error('timeout'));
    const down = await askReport(org1);
    expect(down.status).toBe(502);
    expect(down.body.error.code).toBe('REPORT_SERVICE_UNAVAILABLE');
    spyLog.mockRestore();
  });

  test('si la función dice que el organizador no existe: 404', async () => {
    lambdaReply(404, { error: 'Organizador no encontrado' });
    await askReport(admin, { organizerId: '0123456789abcdef01234567' }).expect(404);
  });

  test('sin REPORTS_API_URL configurada: 503 REPORTS_NOT_CONFIGURED', async () => {
    env.REPORTS_API_URL = undefined;
    const res = await askReport(org1);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('REPORTS_NOT_CONFIGURED');
  });
});

describe('Recordatorios: marca reminderSentAt', () => {
  test('si el organizador cambia la fecha de inicio, el recordatorio se vuelve a habilitar (reminderSentAt = null)', async () => {
    const category = await Category.create({ name: 'Música' });
    const day = 24 * 3600 * 1000;
    const ev = await Event.create({
      title: 'Festival de jazz', description: 'Música en vivo toda la noche.', category: category.id, organizer: org1.user.id,
      location: { venue: 'Parque Central', city: 'Ciudad Quesada' }, startDate: new Date(Date.now() + 10 * day), endDate: new Date(Date.now() + 10.2 * day),
      capacity: 10, availableSpots: 10, status: 'PUBLISHED', reminderSentAt: new Date(),
    });
    // Editar otra cosa NO toca la marca
    await request(app).patch(`/api/events/${ev.id}`).set('Authorization', org1.auth).send({ title: 'Festival de jazz 2026' }).expect(200);
    expect((await Event.findById(ev.id)).reminderSentAt).not.toBeNull();
    // Cambiar la fecha SÍ
    await request(app).patch(`/api/events/${ev.id}`).set('Authorization', org1.auth)
      .send({ startDate: new Date(Date.now() + 12 * day).toISOString(), endDate: new Date(Date.now() + 12.2 * day).toISOString() }).expect(200);
    expect((await Event.findById(ev.id)).reminderSentAt).toBeNull();
  });
});