
const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const User = require('../src/models/User');
const { outbox } = require('../src/services/mailService');

const PASSWORD = 'Clave1234';

// Saca el token del ultimo correo enviado a "email"
function tokenFromMail(email) {
  const mail = [...outbox].reverse().find((m) => m.to === email);
  if (!mail) throw new Error(`No hay correo para ${email}`);
  return mail.html.match(/token=([a-f0-9]{64})/)[1];
}

// Devuelve el valor de la cookie eh_refresh de una respuesta
function refreshCookie(res) {
  const cookie = (res.headers['set-cookie'] || []).find((c) => c.startsWith('eh_refresh='));
  return cookie ? cookie.split(';')[0] : undefined;
}

async function registerAndVerify(email, name = 'Usuario Prueba') {
  await request(app).post('/api/auth/register').send({ name, email, password: PASSWORD }).expect(201);
  await request(app).post('/api/auth/verify-email').send({ token: tokenFromMail(email) }).expect(200);
}

function login(email, password = PASSWORD) {
  return request(app).post('/api/auth/login').send({ email, password });
}

// Crea un usuario directo en la BD con el rol indicado
async function createUser(email, role) {
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  return User.create({ name: `Usuario ${role}`, email, passwordHash, role, emailVerified: true });
}

beforeEach(() => { outbox.length = 0; });

describe('Registro y verificación de correo', () => {
  test('registra como ATTENDEE, no devuelve la contraseña y envía el correo de verificación', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Ana Pérez', email: 'ANA@Correo.com', password: PASSWORD });
    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ email: 'ana@correo.com', role: 'ATTENDEE', emailVerified: false });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toBe('ana@correo.com');
  });

  test('ignora un "role" enviado por el cliente (no se puede registrar como ADMIN)', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Pirata', email: 'pirata@correo.com', password: PASSWORD, role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('ATTENDEE');
  });

  test('correo duplicado responde 409', async () => {
    const body = { name: 'Ana', email: 'ana@correo.com', password: PASSWORD };
    await request(app).post('/api/auth/register').send(body).expect(201);
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  test('contraseña débil y correo inválido responden 400 con el detalle', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Ana', email: 'no-es-correo', password: 'corta' });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['email', 'password']));
  });

  test('no permite iniciar sesión sin verificar el correo (403)', async () => {
    await request(app).post('/api/auth/register').send({ name: 'Ana', email: 'ana@correo.com', password: PASSWORD });
    const res = await login('ana@correo.com');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  test('el enlace de verificación funciona una sola vez', async () => {
    await request(app).post('/api/auth/register').send({ name: 'Ana', email: 'ana@correo.com', password: PASSWORD });
    const token = tokenFromMail('ana@correo.com');
    await request(app).post('/api/auth/verify-email').send({ token }).expect(200);
    const again = await request(app).post('/api/auth/verify-email').send({ token });
    expect(again.status).toBe(400);
  });

  test('reenviar verificación responde igual exista o no el correo', async () => {
    const a = await request(app).post('/api/auth/resend-verification').send({ email: 'nadie@correo.com' });
    expect(a.status).toBe(200);
    expect(outbox).toHaveLength(0);
  });
});

describe('Login y sesión', () => {
  test('login correcto devuelve access token y pone la cookie httpOnly del refresh', async () => {
    await registerAndVerify('ana@correo.com');
    const res = await login('ana@correo.com');
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    const raw = res.headers['set-cookie'].find((c) => c.startsWith('eh_refresh='));
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/Path=\/api\/auth/);
  });

  test('contraseña incorrecta y correo inexistente dan el MISMO mensaje (401)', async () => {
    await registerAndVerify('ana@correo.com');
    const wrong = await login('ana@correo.com', 'Otra1234');
    const ghost = await login('nadie@correo.com');
    expect(wrong.status).toBe(401);
    expect(ghost.status).toBe(401);
    expect(wrong.body.error.message).toBe(ghost.body.error.message);
  });

  test('5 intentos fallidos bloquean la cuenta (423) aunque luego use la contraseña correcta', async () => {
    await registerAndVerify('ana@correo.com');
    for (let i = 0; i < 5; i += 1) await login('ana@correo.com', 'Mala1234').expect(401);
    const res = await login('ana@correo.com');
    expect(res.status).toBe(423);
    expect(res.body.error.code).toBe('ACCOUNT_LOCKED');
  });

  test('GET /me sin token responde 401 y con token devuelve el usuario', async () => {
    await request(app).get('/api/auth/me').expect(401);
    await request(app).get('/api/auth/me').set('Authorization', 'Bearer token-falso').expect(401);
    await registerAndVerify('ana@correo.com');
    const { body } = await login('ana@correo.com');
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.data.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe('ana@correo.com');
  });

  test('refresh rota el token; reutilizar el viejo cierra TODAS las sesiones', async () => {
    await registerAndVerify('ana@correo.com');
    const first = refreshCookie(await login('ana@correo.com'));

    const r1 = await request(app).post('/api/auth/refresh').set('Cookie', first);
    expect(r1.status).toBe(200);
    const second = refreshCookie(r1);
    expect(second).not.toBe(first);

    // Alguien reutiliza el token viejo (robado): se rechaza y se revocan todos
    await request(app).post('/api/auth/refresh').set('Cookie', first).expect(401);
    // Incluso el token nuevo deja de servir
    await request(app).post('/api/auth/refresh').set('Cookie', second).expect(401);
  });

  test('logout invalida el refresh token', async () => {
    await registerAndVerify('ana@correo.com');
    const cookie = refreshCookie(await login('ana@correo.com'));
    await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(204);
    await request(app).post('/api/auth/refresh').set('Cookie', cookie).expect(401);
  });

  test('refresh sin cookie responde 401', async () => {
    await request(app).post('/api/auth/refresh').expect(401);
  });
});

describe('Recuperación de contraseña', () => {
  test('restablece la contraseña, el enlace es de un solo uso y cierra las sesiones viejas', async () => {
    await registerAndVerify('ana@correo.com');
    const oldCookie = refreshCookie(await login('ana@correo.com'));

    await request(app).post('/api/auth/forgot-password').send({ email: 'ana@correo.com' }).expect(200);
    const token = tokenFromMail('ana@correo.com');
    await request(app).post('/api/auth/reset-password').send({ token, password: 'Nueva1234' }).expect(200);

    await request(app).post('/api/auth/reset-password').send({ token, password: 'Otra12345' }).expect(400);
    await login('ana@correo.com').expect(401); // la vieja ya no sirve
    await login('ana@correo.com', 'Nueva1234').expect(200);
    await request(app).post('/api/auth/refresh').set('Cookie', oldCookie).expect(401);
  });

  test('forgot-password no revela si el correo existe', async () => {
    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'nadie@correo.com' });
    expect(res.status).toBe(200);
    expect(outbox).toHaveLength(0);
  });
});

describe('Autorización por roles (/api/users solo ADMIN)', () => {
  async function tokenFor(email, role) {
    const user = await createUser(email, role);
    const res = await login(email);
    return { user, token: res.body.data.accessToken };
  }

  test('sin token 401; ATTENDEE y ORGANIZER reciben 403', async () => {
    await request(app).get('/api/users').expect(401);
    const attendee = await tokenFor('asistente@correo.com', 'ATTENDEE');
    const organizer = await tokenFor('organizador@correo.com', 'ORGANIZER');
    await request(app).get('/api/users').set('Authorization', `Bearer ${attendee.token}`).expect(403);
    await request(app).get('/api/users').set('Authorization', `Bearer ${organizer.token}`).expect(403);
  });

  test('ADMIN lista usuarios con paginación y cambia el rol de otro usuario', async () => {
    const admin = await tokenFor('admin@correo.com', 'ADMIN');
    const other = await createUser('otro@correo.com', 'ATTENDEE');

    const list = await request(app).get('/api/users?limit=1').set('Authorization', `Bearer ${admin.token}`);
    expect(list.status).toBe(200);
    expect(list.body.meta).toMatchObject({ page: 1, limit: 1, total: 2, totalPages: 2 });

    const res = await request(app).patch(`/api/users/${other.id}/role`)
      .set('Authorization', `Bearer ${admin.token}`).send({ role: 'ORGANIZER' });
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('ORGANIZER');
  });

  test('ADMIN no puede cambiar su propio rol ni asignar un rol inexistente', async () => {
    const admin = await tokenFor('admin@correo.com', 'ADMIN');
    await request(app).patch(`/api/users/${admin.user.id}/role`)
      .set('Authorization', `Bearer ${admin.token}`).send({ role: 'ATTENDEE' }).expect(400);
    const other = await createUser('otro@correo.com', 'ATTENDEE');
    await request(app).patch(`/api/users/${other.id}/role`)
      .set('Authorization', `Bearer ${admin.token}`).send({ role: 'SUPERUSER' }).expect(400);
  });

  test('desactivar a un usuario lo saca de inmediato (su token deja de servir)', async () => {
    const admin = await tokenFor('admin@correo.com', 'ADMIN');
    const victim = await tokenFor('otro@correo.com', 'ATTENDEE');
    await request(app).patch(`/api/users/${victim.user.id}/status`)
      .set('Authorization', `Bearer ${admin.token}`).send({ isActive: false }).expect(200);
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${victim.token}`).expect(401);
  });
});

describe('Google OAuth', () => {
  test('sin credenciales de Google configuradas responde 503 (no se cae)', async () => {
    const env = require('../src/config/env');
    const saved = env.GOOGLE_CLIENT_ID;
    env.GOOGLE_CLIENT_ID = undefined; // simula que no se configuró Google
    const res = await request(app).get('/api/auth/google');
    env.GOOGLE_CLIENT_ID = saved;
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('GOOGLE_NOT_CONFIGURED');
  });

  test('callback con state que no coincide responde 400 (protección CSRF)', async () => {
    const res = await request(app).get('/api/auth/google/callback?code=abc&state=falso');
    expect(res.status).toBe(400);
  });
});