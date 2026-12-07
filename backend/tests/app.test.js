const request = require('supertest');
const express = require('express');
const { z } = require('zod');
const app = require('../src/app');
const validate = require('../src/middlewares/validate');
const errorHandler = require('../src/middlewares/errorHandler');

describe('GET /api/health', () => {
  test('responde 200 e indica que MongoDB está conectado', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'ok', database: 'up' });
  });
});

describe('Manejo centralizado de errores', () => {
  test('una ruta inexistente responde 404 con la estructura estándar', async () => {
    const res = await request(app).get('/api/no-existe');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Ruta no encontrada: GET /api/no-existe' },
    });
  });

  test('un JSON mal formado responde 400, no 500', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"mal": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  test('un error inesperado responde 500 con mensaje genérico', async () => {
    const mini = express();
    mini.get('/boom', async () => { throw new Error('detalle interno secreto'); });
    mini.use(errorHandler);
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(mini).get('/boom');
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(res.body.error).toMatchObject({ code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado' });
  });
});

describe('Middleware de validación (Zod)', () => {
  const mini = express();
  mini.use(express.json());
  mini.post('/eco', validate({ body: z.object({ nombre: z.string().min(2), edad: z.number().int() }) }), (req, res) => res.json(req.body));
  mini.use(errorHandler);

  test('datos válidos pasan al controlador', async () => {
    const res = await request(mini).post('/eco').send({ nombre: 'Ana', edad: 20 });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ nombre: 'Ana', edad: 20 });
  });

  test('datos inválidos responden 400 con el detalle de cada campo', async () => {
    const res = await request(mini).post('/eco').send({ nombre: 'A', edad: 'veinte' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.details.map((d) => d.field).sort()).toEqual(['edad', 'nombre']);
  });
});

describe('Middlewares de seguridad', () => {
  test('Helmet agrega encabezados de seguridad y oculta X-Powered-By', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('CORS permite el origen del frontend configurado', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:3000');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  test('CORS NO autoriza un origen desconocido', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://sitio-malicioso.com');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('el rate limit informa el límite en los encabezados', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers.ratelimit).toBeDefined();
  });
});

describe('Documentación', () => {
  test('Swagger UI está disponible en /api/docs', async () => {
    const res = await request(app).get('/api/docs/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('swagger-ui');
  });
});