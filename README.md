# EventHub

Plataforma web para publicar eventos, reservar espacios, emitir entradas digitales con código QR y validarlas en el acceso.
Proyecto Final de **ISW-621**, Ingeniería del Software, Universidad Técnica Nacional, Sede San Carlos.

**Integrantes:** Daniela Rojas Chaves · Brandon Prado Mora · Luis Carlos Jiménez Rodríguez

## Enlaces

| Qué | Enlace |
|---|---|
| Aplicación | https://eventhub-utn-web.onrender.com |
| API (Swagger) | https://eventhub-utn-api.onrender.com/api/docs |
| Documentación técnica | [docs/DOCUMENTACION_TECNICA.md](docs/DOCUMENTACION_TECNICA.md) |
| Declaración de uso de IA | [docs/DECLARACION_IA.md](docs/DECLARACION_IA.md) |

> El backend está en el plan gratis de Render: si nadie lo usó en los últimos 15 minutos, la primera carga tarda cerca de 1 minuto.

## Tecnologías

| Parte | Tecnología |
|---|---|
| Backend | Node.js 24, Express 5, MongoDB Atlas + Mongoose 9, Zod, JWT + refresh token en cookie httpOnly, Google OAuth 2.0 |
| Frontend | Nuxt 4 (Vue 3) en modo SPA |
| Serverless | AWS Lambda + API Gateway (reporte PDF), EventBridge Scheduler (cron), Amazon S3, Amazon SES, Serverless Framework 3 |
| Pruebas | Jest + Supertest: 110 pruebas automatizadas |
| Despliegue | Render (Blueprint `render.yaml`) + AWS |

## Estructura

```
eventhub/
├── backend/      API REST (Express + Mongoose) y sus pruebas
├── frontend/     Aplicación Nuxt 4
├── serverless/   Funciones Lambda, cron e infraestructura AWS (serverless.yml)
├── docs/         Documentación técnica, declaración de IA y evidencias
└── render.yaml   Infraestructura de despliegue en Render
```

## Ejecutar en una PC

**Requisitos:** Node.js 24 y npm 11, y una base MongoDB Atlas (las transacciones necesitan un replica set; Atlas lo es). Para imágenes, correos y reportes también se necesitan una cuenta de AWS y credenciales de Google OAuth.

### 1. Backend (puerto 4000)

```bash
cd backend
cp .env.example .env      # en Windows: copy .env.example .env
# completar .env (ver docs/DOCUMENTACION_TECNICA.md, sección "Variables de entorno")
npm install
npm run seed:admin        # crea el primer administrador
npm run seed:demo         # opcional: datos de demostración
npm run dev
```

Swagger: http://localhost:4000/api/docs

### 2. Frontend (puerto 3000)

```bash
cd frontend
npm install
npm run dev
```

Abrir http://localhost:3000. En desarrollo usa la API de `http://localhost:4000/api`.

### 3. Serverless (AWS)

```bash
cd serverless
cp .env.example .env      # MONGODB_URI, MAIL_FROM, INTERNAL_API_KEY
npm install
npx serverless deploy     # requiere credenciales de AWS (aws configure)
```

La URL que imprime el despliegue va en `REPORTS_API_URL` del backend, con la misma clave en `REPORTS_API_KEY`.

## Pruebas

```bash
cd backend
npm test
```

Usan una base **exclusiva** de pruebas (`MONGODB_URI_TEST`, cuyo nombre debe terminar en `_test`, porque las pruebas borran datos). Cubren autenticación, autorización, validaciones, eventos, reservaciones con **concurrencia**, entradas QR, reseñas, dashboards y la comunicación con la función serverless.

## Cuentas de demostración

`npm run seed:demo` crea `organizadora@demo.eventhub.test`, `organizador@demo.eventhub.test` y los asistentes `ana@…`, `beto@…`, `carla@…`, `diego@…`, `elena@…`, `fabian@…` (dominio `@demo.eventhub.test`). La contraseña es la de `SEED_DEMO_PASSWORD` y no está en el repositorio: se entrega aparte.