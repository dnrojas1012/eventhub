# EventHub: documentación técnica

Proyecto Final ISW-621 · Daniela Rojas Chaves · Brandon Prado Mora · Luis Carlos Jiménez Rodríguez

## Contenido

1. [Arquitectura general](#1-arquitectura-general)
2. [Diagrama de componentes](#2-diagrama-de-componentes)
3. [Organización del backend](#3-organización-del-backend)
4. [Base de datos](#4-base-de-datos)
5. [Reglas de negocio y consistencia](#5-reglas-de-negocio-y-consistencia)
6. [Seguridad](#6-seguridad)
7. [Endpoints](#7-endpoints)
8. [Integraciones externas](#8-integraciones-externas)
9. [Variables de entorno](#9-variables-de-entorno)
10. [Frontend](#10-frontend)
11. [Pruebas automatizadas](#11-pruebas-automatizadas)
12. [Despliegue](#12-despliegue)
13. [Supuestos y limitaciones](#13-supuestos-y-limitaciones)

---

## 1. Arquitectura general

EventHub tiene tres partes que se despliegan por separado:

| Parte | Responsabilidad | Dónde corre |
|---|---|---|
| **Frontend** (Nuxt 4, SPA) | Pantallas por rol: catálogo, reservas, entradas QR, panel del organizador, validación, administración | Render, Static Site |
| **Backend** (Express + Mongoose) | API REST: autenticación, reglas de negocio, autorización, acceso a datos | Render, Web Service |
| **Serverless** (AWS) | Reporte PDF bajo demanda, cron diario de reportes, recordatorios de eventos | AWS Lambda + API Gateway + EventBridge Scheduler |

Servicios administrados: **MongoDB Atlas** (base de datos), **Amazon S3** (imágenes de eventos y reportes PDF, bucket privado), **Amazon SES** (correos) y **Google OAuth 2.0** (inicio de sesión).

**Decisiones principales:**

- **Arquitectura en capas** en el backend: rutas → middlewares → controladores → servicios → repositorios → modelos. Cada capa tiene una sola responsabilidad: los controladores no tienen lógica de negocio y los servicios no conocen HTTP.
- El frontend llama a la API en **el mismo dominio** (`/api`), y Render reenvía esas peticiones al backend. Así la cookie del refresh token es de primera parte y funciona en todos los navegadores.
- El trabajo pesado o programado (PDF, cron, recordatorios) está en **funciones serverless**, fuera del backend. El backend se comunica con ellas por HTTP, a través de API Gateway, con una clave interna.

## 2. Diagrama de componentes

```mermaid
flowchart LR
  subgraph Cliente
    U[Navegador o celular]
  end
  subgraph Render
    W[Frontend Nuxt 4<br/>sitio estático]
    A[Backend Express<br/>API REST]
  end
  subgraph AWS
    G[API Gateway<br/>POST /reports]
    L1[Lambda<br/>generateReport]
    EB[EventBridge Scheduler]
    L2[Lambda<br/>scheduledReport<br/>diario 11 p. m.]
    L3[Lambda<br/>eventReminders<br/>cada hora]
    S3[(S3 privado<br/>imágenes y PDF)]
    SES[SES<br/>correos]
  end
  DB[(MongoDB Atlas)]
  GO[Google OAuth 2.0]

  U -- HTTPS --> W
  W -- "/api/* (rewrite)" --> A
  A -- Mongoose --> DB
  A -- imágenes --> S3
  A -- correos --> SES
  A -- OAuth --> GO
  A -- "x-api-key" --> G --> L1
  L1 --> DB
  L1 --> S3
  EB --> L2
  EB --> L3
  L2 --> DB
  L2 --> S3
  L2 --> SES
  L3 --> DB
  L3 --> SES
```

**Flujo del reporte PDF (RC-02):** el organizador pulsa "Generar reporte PDF" → el backend revisa su JWT y su rol → llama a API Gateway con `x-api-key` → la Lambda consulta MongoDB, calcula las estadísticas, genera el PDF (pdf-lib), lo guarda en S3 y devuelve un enlace firmado de 1 hora → el frontend muestra el enlace.

## 3. Organización del backend

```
backend/src/
├── config/        env.js (valida variables con Zod al arrancar), db.js
├── routes/        Endpoints por módulo; aplican middlewares
├── middlewares/   authenticate, optionalAuth, authorize, validate, uploadImage,
│                  rateLimiters, requestLogger, notFound, errorHandler
├── controllers/   HTTP <-> servicio (sin lógica de negocio)
├── services/      Reglas de negocio (reservar, validar entrada, calificar, etc.)
├── repositories/  Consultas a MongoDB (incluye operaciones atómicas y aggregate)
├── models/        Esquemas de Mongoose con validaciones e índices
├── validators/    Esquemas Zod de cada endpoint
├── utils/         AppError, transacciones, permisos, paginación, notificaciones
├── docs/          openapi.js (Swagger UI en /api/docs)
└── scripts/       seedAdmin.js, seedDemo.js
```

**Middlewares** (en `app.js`, en este orden): Helmet (encabezados de seguridad) → CORS (solo el frontend autorizado, con credenciales) → registro de peticiones → `express.json` (máx. 1 MB) y `cookie-parser` → Swagger → rate limiting → rutas → 404 → manejador central de errores.

**Formato de respuestas:**

| Caso | Forma |
|---|---|
| Éxito | `{ "data": ... }` |
| Lista paginada | `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }` |
| Error | `{ "error": { "code": "SOLD_OUT", "message": "...", "details": [...] } }` |

Los errores esperados se lanzan como `AppError(status, code, message)`. Los inesperados responden 500 sin mostrar detalles internos en producción.

## 4. Base de datos

MongoDB Atlas, base `eventhub` (las pruebas usan `eventhub_test`). Siete colecciones relacionadas por referencias (`ObjectId`).

```mermaid
erDiagram
  USER ||--o{ REFRESH_TOKEN : "tiene sesiones"
  USER ||--o{ EVENT : "organiza"
  CATEGORY ||--o{ EVENT : "clasifica"
  USER ||--o{ RESERVATION : "reserva"
  EVENT ||--o{ RESERVATION : "recibe"
  RESERVATION ||--|| TICKET : "genera"
  EVENT ||--o{ TICKET : "admite"
  USER ||--o{ REVIEW : "escribe"
  EVENT ||--o{ REVIEW : "recibe"

  USER {
    ObjectId _id
    string name
    string email "único"
    string passwordHash "select false"
    string googleId "único, sparse"
    string role "ATTENDEE | ORGANIZER | ADMIN"
    bool isActive
    bool emailVerified
    string emailVerifyTokenHash
    string resetTokenHash
    int failedLoginAttempts
    date lockUntil
  }
  REFRESH_TOKEN {
    ObjectId _id
    ObjectId user
    string tokenHash "único"
    date expiresAt "TTL"
    date revokedAt
  }
  CATEGORY {
    ObjectId _id
    string name "único, sin distinguir tildes ni mayúsculas"
    string description
    bool isActive
  }
  EVENT {
    ObjectId _id
    string title
    string description
    ObjectId category
    ObjectId organizer
    object location "venue, address, city"
    date startDate
    date endDate
    int capacity
    int availableSpots
    number price
    string status "DRAFT | PUBLISHED | CANCELLED"
    string imageKey "clave en S3"
    number ratingAvg
    int ratingCount
    date reminderSentAt
  }
  RESERVATION {
    ObjectId _id
    ObjectId event
    ObjectId user
    string status "CONFIRMED | CANCELLED"
    string cancelledBy
    date createdAt
  }
  TICKET {
    ObjectId _id
    string code "único, EH-XXXXXXXX"
    ObjectId reservation "único"
    ObjectId event
    ObjectId user
    string status "VALID | USED | CANCELLED"
    date usedAt
    ObjectId validatedBy
  }
  REVIEW {
    ObjectId _id
    ObjectId event
    ObjectId user
    int rating "1 a 5"
    string comment
    string status "VISIBLE | HIDDEN"
    string moderationReason
  }
```

**Índices** (cada uno responde a una consulta real):

| Colección | Índice | Para qué |
|---|---|---|
| users | `email` único; `googleId` único sparse; `{ role, createdAt }` | Login, Google, listado del admin |
| refreshtokens | `tokenHash` único; `expiresAt` TTL | Buscar la sesión; MongoDB borra solo las vencidas |
| categories | `name` único con collation `es` (fuerza 1) | "Música" y "musica" son la misma categoría |
| events | `{ status, startDate }`; `{ category, status, startDate }`; `{ organizer, createdAt }` | Catálogo, filtro por categoría, "mis eventos", recordatorios |
| reservations | `{ event, user }` **único parcial** (`status: CONFIRMED`); `{ user, createdAt }`; `{ event, status, createdAt }` | Una reservación activa por persona y evento; historial; lista del organizador |
| tickets | `code` único; `reservation` único; `{ user, createdAt }`; `{ event, status }` | Una entrada por reservación; "mis entradas"; estadísticas |
| reviews | `{ event, user }` único; `{ event, status, createdAt }` | Una reseña por persona y evento; listado público |

**Agregaciones** (Aggregation Framework): dashboards del organizador (`$facet` con conteos por estado, ocupación, próximos y calificación) y del administrador (`$group`, `$lookup` para top 5 y eventos por categoría), reservaciones por día con `$dateToString` en zona `America/Costa_Rica`, y el recálculo del promedio de reseñas.

## 5. Reglas de negocio y consistencia

| Regla | Cómo se garantiza |
|---|---|
| **Sin sobreventa** (dos personas no toman el último espacio) | `findOneAndUpdate({ _id, availableSpots: { $gte: 1 } }, { $inc: { availableSpots: -1 } })`: la condición y la resta son **una sola operación atómica**. Prueba: 10 peticiones simultáneas por 1 espacio → exactamente 1 éxito. |
| **Reservación + entrada juntas** | Transacción de MongoDB (`withTransaction`): resta del espacio, reservación y entrada se confirman todas o ninguna. |
| **Una reservación activa por persona y evento** | Índice único parcial `{ event, user }` solo para `CONFIRMED`. Si la persona cancela, puede volver a reservar. |
| **Cancelar** | El asistente puede cancelar hasta **24 horas antes** del inicio. Se devuelve el espacio en la misma transacción y la entrada queda `CANCELLED`. |
| **Cancelar un evento** | Cancela todas sus reservaciones y entradas en una transacción. Los correos se envían **después** del commit. |
| **Entrada de un solo uso** | `markUsedIfValid`: actualización condicionada a `status: VALID`. Prueba: 5 escaneos simultáneos → 1 válido y 4 "ya utilizada". |
| **QR imposible de falsificar** | Contenido `EH1.<idEntrada>.<firma>`, donde la firma es HMAC-SHA256 con `TICKET_QR_SECRET` y se compara con `timingSafeEqual`. |
| **Publicar** | Exige imagen y fecha de inicio futura. Un borrador solo lo ve su organizador o un ADMIN (para los demás es 404). |
| **Calificar** | Solo un ATTENDEE con la entrada **validada** (`USED`), una vez por evento. Las reseñas ocultas por el ADMIN no cuentan en el promedio. |
| **Recordatorio sin duplicados** | La Lambda marca `reminderSentAt` con un `updateOne` condicionado a `reminderSentAt: null`; solo la ejecución que logra marcar envía. Si cambia la fecha del evento, la marca vuelve a `null`. |
| **Capacidad** | Al editar, no puede quedar por debajo de lo ya reservado. El cambio usa `$inc` atómico. |

## 6. Seguridad

| Tema | Implementación |
|---|---|
| Contraseñas | bcrypt (12 rondas). Mínimo 8 caracteres, con mayúscula, minúscula y número. |
| Fuerza bruta | Bloqueo de la cuenta 15 minutos tras 5 intentos fallidos (423). Rate limit: 10 intentos cada 15 min en login, registro y recuperación; 300 peticiones cada 15 min en general, por IP real del visitante. |
| Sesión | Access token JWT de 15 minutos, guardado solo en memoria en el frontend. Refresh token aleatorio en cookie `httpOnly` y `Secure` (en producción), guardado como hash, **rotado** en cada uso y con detección de reutilización. |
| Verificación y recuperación | Tokens aleatorios de un solo uso, guardados como hash SHA-256, que vencen en 1 hora. Las respuestas no revelan si un correo existe. |
| Google OAuth | Parámetro `state` aleatorio en cookie (protección CSRF). El token nunca viaja en la URL. |
| Autorización | `authorize(roles)` en las rutas, más reglas de propiedad en los servicios (solo el organizador de ese evento o un ADMIN). Para recursos ajenos se responde 404, para no confirmar que existen. |
| Validación | Zod en cada endpoint (cuerpo, parámetros y query). Búsqueda con texto escapado (sin inyección de expresiones regulares). |
| Archivos | Multer en memoria, máximo 2 MB. Tipo real por *magic bytes* (JPG, PNG, WebP). Nombre aleatorio en un bucket S3 privado; se ven con URL firmada temporal. |
| Encabezados y CORS | Helmet; CORS solo para el origen del frontend. |
| Secretos | Variables de entorno validadas al arrancar. `.env` fuera de Git; en Render, como variables `sync: false`. |
| AWS | El backend en Render usa un usuario IAM con permiso mínimo (solo `events/*` del bucket y `ses:SendEmail`). Las Lambdas tienen su propio rol con acceso solo a su bucket y a SES. |
| Comunicación interna | El backend se autentica ante API Gateway con `x-api-key`. Si la Lambda no responde a tiempo (25 s), el backend corta y responde 502. |

## 7. Endpoints

Documentación interactiva con ejemplos de cada respuesta y error: **Swagger UI** en `/api/docs` (JSON en `/api/docs.json`). En total son 44 operaciones:

| Método | Ruta | Módulo | Descripción | Acceso |
|---|---|---|---|---|
| GET | `/api/health` | Sistema | Estado de la API y de la conexión a MongoDB | Pública |
| POST | `/api/auth/register` | Autenticación | Crear cuenta (rol ATTENDEE) y enviar correo de verificación | Pública |
| POST | `/api/auth/verify-email` | Autenticación | Verificar el correo con el token del enlace (vence en 1 h, un solo uso) | Pública |
| POST | `/api/auth/resend-verification` | Autenticación | Reenviar el correo de verificación (responde igual exista o no el correo) | Pública |
| POST | `/api/auth/login` | Autenticación | Iniciar sesión con correo y contraseña | Pública |
| POST | `/api/auth/refresh` | Autenticación | Renovar el access token usando la cookie eh_refresh (rota el refresh token) | Pública |
| POST | `/api/auth/logout` | Autenticación | Cerrar sesión: revoca el refresh token y borra la cookie | Pública |
| POST | `/api/auth/forgot-password` | Autenticación | Solicitar enlace para restablecer contraseña (vence en 1 h) | Pública |
| POST | `/api/auth/reset-password` | Autenticación | Cambiar la contraseña con el token del correo (un solo uso; cierra todas las sesiones) | Pública |
| GET | `/api/auth/me` | Autenticación | Datos del usuario autenticado | JWT |
| GET | `/api/auth/google` | Autenticación | Iniciar sesión con Google (redirige a Google; abrir en el navegador, no en Swagger) | Pública |
| GET | `/api/auth/google/callback` | Autenticación | Google regresa aquí; crea la sesión y redirige al frontend | Pública |
| GET | `/api/users` | Usuarios (ADMIN) | Listar usuarios con filtros y paginación | JWT |
| PATCH | `/api/users/{id}/role` | Usuarios (ADMIN) | Cambiar el rol de un usuario | JWT |
| PATCH | `/api/users/{id}/status` | Usuarios (ADMIN) | Activar o desactivar una cuenta (desactivar cierra sus sesiones) | JWT |
| GET | `/api/categories` | Categorías | Listar categorías activas (público). El ADMIN puede pedir también las inactivas. | Pública |
| POST | `/api/categories` | Categorías | Crear categoría (ADMIN) | JWT |
| PATCH | `/api/categories/{id}` | Categorías | Editar o desactivar una categoría (ADMIN) | JWT |
| DELETE | `/api/categories/{id}` | Categorías | Borrar una categoría sin eventos (ADMIN) | JWT |
| GET | `/api/events` | Eventos | Catálogo público: eventos publicados y próximos, con búsqueda, filtros y paginación | Pública |
| POST | `/api/events` | Eventos | Crear evento (ORGANIZER o ADMIN). Queda en borrador (DRAFT). | JWT |
| GET | `/api/events/manage` | Eventos | Panel de gestión: el ORGANIZER ve sus eventos (todos los estados); el ADMIN ve todos | JWT |
| GET | `/api/events/{id}` | Eventos | Detalle de un evento. Un borrador solo lo ve su organizador o un ADMIN. | Pública |
| PATCH | `/api/events/{id}` | Eventos | Editar un evento propio (o cualquiera si es ADMIN). Se puede enviar solo lo que cambia. | JWT |
| PUT | `/api/events/{id}/image` | Eventos | Subir o reemplazar la imagen (JPG, PNG o WebP, máx. 2 MB). Se guarda en S3 privado. | JWT |
| POST | `/api/events/{id}/publish` | Eventos | Publicar un borrador (debe tener imagen y fecha futura) | JWT |
| POST | `/api/events/{id}/cancel` | Eventos | Cancelar un evento (con motivo) | JWT |
| GET | `/api/events/{id}/reservations` | Reservaciones | Quiénes reservaron un evento (organizador del evento o ADMIN) | JWT |
| GET | `/api/reservations` | Reservaciones | Todas las reservaciones del sistema (ADMIN, RF-09) | JWT |
| POST | `/api/reservations` | Reservaciones | Reservar 1 espacio (ATTENDEE). Transacción + resta atómica: sin sobreventa. | JWT |
| GET | `/api/reservations/me` | Reservaciones | Mi historial de reservaciones (más reciente primero) | JWT |
| GET | `/api/reservations/{id}` | Reservaciones | Detalle (dueño, organizador del evento o ADMIN) | JWT |
| POST | `/api/reservations/{id}/cancel` | Reservaciones | Cancelar mi reservación (hasta 24 h antes del inicio). Devuelve el espacio. | JWT |
| GET | `/api/tickets/me` | Entradas | Mis entradas | JWT |
| GET | `/api/tickets/{id}` | Entradas | Detalle de una entrada. Si es suya y está VALID, incluye el QR (qrImage es una imagen PNG en data URL). | JWT |
| POST | `/api/tickets/validate` | Entradas | Validar una entrada en el acceso al evento (organizador del evento o ADMIN). La marca como USADA. | JWT |
| GET | `/api/events/{id}/reviews` | Reseñas | Reseñas visibles de un evento + promedio (público). El ADMIN puede pedir las ocultas. | Pública |
| POST | `/api/events/{id}/reviews` | Reseñas | Calificar (1 a 5) y comentar. Solo un ATTENDEE que ASISTIÓ (entrada validada). Una por evento. | JWT |
| PATCH | `/api/reviews/{id}` | Reseñas | Editar mi reseña | JWT |
| DELETE | `/api/reviews/{id}` | Reseñas | Borrar mi reseña (o cualquiera si es ADMIN) | JWT |
| PATCH | `/api/reviews/{id}/moderation` | Reseñas | Moderación (ADMIN): ocultar o volver a mostrar una reseña. Las ocultas no cuentan en el promedio. | JWT |
| GET | `/api/dashboard/organizer` | Dashboards | Dashboard del organizador (RF-08): eventos, activos, reservaciones, espacios, próximos, ocupación | JWT |
| GET | `/api/dashboard/admin` | Dashboards | Dashboard administrativo (RF-09): usuarios, eventos, reservaciones, top eventos, categorías, moderación | JWT |
| POST | `/api/reports/organizer` | Reportes | Genera el reporte PDF del organizador. Lo hace una función Lambda (API Gateway), lo guarda en S3 y devuelve un enlace firmado | JWT |

"JWT" quiere decir que la ruta exige `Authorization: Bearer <accessToken>`. El rol requerido se indica en la descripción y lo aplica el backend.

## 8. Integraciones externas

| Servicio | Para qué | Cómo se integra |
|---|---|---|
| **MongoDB Atlas** | Base de datos (replica set, permite transacciones) | Backend con Mongoose; Lambdas con el driver oficial `mongodb` |
| **Amazon S3** | Imágenes de eventos (`events/`) y reportes PDF (`reports/`) | Bucket privado con cifrado AES256. Se suben desde el backend o la Lambda y se leen con URL firmada |
| **Amazon SES** | Verificación de correo, recuperación de contraseña, confirmación y cancelación de reservaciones, cancelación de eventos, reporte diario y recordatorios | API SESv2. Cuenta en *sandbox*: solo envía a direcciones verificadas |
| **AWS Lambda + API Gateway** | `generateReport`: reporte PDF del organizador bajo demanda (RC-01, RC-02) | HTTP API `POST /reports`, autenticada con `x-api-key` |
| **Amazon EventBridge Scheduler** | `scheduledReport` todos los días a las 23:00 (America/Costa_Rica) y `eventReminders` cada hora (RC-04, RF-10) | Definidos en `serverless/serverless.yml` |
| **Google OAuth 2.0** | Inicio de sesión con Google | `google-auth-library`: flujo *authorization code* con `state` |
| **Render** | Hospedaje del backend y del frontend | Blueprint `render.yaml` |

## 9. Variables de entorno

Los valores reales **no** están en el repositorio. Cada carpeta tiene su `.env.example`.

**Backend (`backend/.env`)**

| Variable | Obligatoria | Descripción |
|---|---|---|
| `NODE_ENV` | No | `development`, `test` o `production` |
| `PORT` | No | Puerto (4000 por defecto; Render lo asigna) |
| `MONGODB_URI` | Sí | Cadena de conexión a la base `eventhub` |
| `MONGODB_URI_TEST` | Para pruebas | Base de pruebas (debe terminar en `_test`) |
| `CORS_ORIGINS` | No | Orígenes permitidos, separados por coma |
| `JWT_ACCESS_SECRET` | Sí | Clave para firmar los JWT (mínimo 32 caracteres) |
| `JWT_ACCESS_EXPIRES` | No | Vigencia del access token (15m) |
| `REFRESH_TOKEN_DAYS` | No | Vigencia del refresh token (7) |
| `FRONTEND_URL` | No | URL del frontend (enlaces de los correos, regreso de Google) |
| `API_PUBLIC_URL` | No | URL pública de la API (redirect URI de Google) |
| `MAIL_PROVIDER` | No | `console` (solo muestra en terminal) o `ses` |
| `MAIL_FROM` | Con SES | Remitente verificado en SES |
| `AWS_REGION` | No | Región de AWS (us-east-2) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | En Render | Credenciales del usuario IAM `eventhub-render` (en local se usa el perfil de `aws configure`) |
| `TICKET_QR_SECRET` | Sí | Clave HMAC para firmar los QR (mínimo 32 caracteres) |
| `S3_BUCKET` | No | Bucket de imágenes (sin él, subir imágenes responde 503) |
| `SIGNED_URL_SECONDS` | No | Vigencia de las URL firmadas (3600) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | No | Credenciales OAuth (sin ellas, Google responde 503) |
| `REPORTS_API_URL`, `REPORTS_API_KEY` | No | Endpoint de API Gateway y clave interna (sin ellas, el reporte responde 503) |
| `REPORTS_TIMEOUT_MS` | No | Espera máxima a la Lambda (25000) |
| `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Para `seed:admin` | Primer administrador |
| `SEED_DEMO_PASSWORD` | Para `seed:demo` | Contraseña de las cuentas demo |

**Serverless (`serverless/.env`)**

| Variable | Descripción |
|---|---|
| `MONGODB_URI` | Misma base que el backend |
| `MAIL_FROM` | Remitente verificado en SES |
| `INTERNAL_API_KEY` | Clave que debe enviar el backend en `x-api-key` (igual a `REPORTS_API_KEY`) |

**Frontend**

| Variable | Descripción |
|---|---|
| `NUXT_PUBLIC_API_BASE` | Opcional. URL de la API. Por defecto es `http://localhost:4000/api` en desarrollo y `/api` en producción |

## 10. Frontend

Nuxt 4 en modo SPA (`ssr: false`), publicado como sitio estático. Es responsive con CSS propio y tiene un menú plegable en celular.

| Rol | Pantallas |
|---|---|
| Visitante | Catálogo con búsqueda y filtros, detalle, registro, login (correo o Google), verificación, recuperación de contraseña |
| ATTENDEE | Reservar, mis reservaciones (cancelar), mis entradas, entrada con QR, calificar y comentar |
| ORGANIZER | Panel con estadísticas y reporte PDF, gestión de eventos (crear, editar, imagen, publicar, cancelar), lista de asistentes, validación de entradas con la cámara (`qr-scanner`) |
| ADMIN | Lo anterior + dashboard general, usuarios y roles, categorías, todas las reservaciones, moderación de reseñas |

**Sesión:** `useAuth` guarda el access token en memoria y renueva la sesión con la cookie al recargar. `useApi` agrega el token y, ante un 401, renueva **una sola vez a la vez** (evita que la rotación del refresh token interprete dos renovaciones simultáneas como robo). El middleware de rol del frontend es solo de usabilidad: la autorización real la hace el backend.

## 11. Pruebas automatizadas

Jest + Supertest sobre la aplicación Express real y una base de pruebas en Atlas (que también permite transacciones). Comando: `npm test` en `backend/`.

| Archivo | Pruebas | Qué cubre |
|---|---|---|
| `app.test.js` | 11 | Salud, 404, JSON mal formado, error 500 genérico, validación, Helmet, CORS, rate limit, Swagger |
| `auth.test.js` | 22 | Registro, verificación, login, bloqueo, refresh con rotación y reutilización, logout, recuperación, roles |
| `events.test.js` | 24 | Categorías, crear, editar, imagen (tipo y tamaño), publicar, cancelar, catálogo y filtros, permisos |
| `reservations.test.js` | 16 | Reservar, validaciones, **concurrencia** (10 por 1 espacio, 12 por 5, la misma persona 5 veces), cancelar (24 h), historial |
| `tickets.test.js` | 11 | Emisión, QR, validación, **doble uso simultáneo**, QR alterado, permisos, cancelación |
| `reviews.test.js` | 11 | Solo quien asistió, una por evento, rango, promedio, editar y borrar, moderación |
| `dashboard.test.js` | 7 | Números exactos de los dashboards con datos conocidos, aislamiento entre organizadores |
| `reports.test.js` | 8 | Comunicación con la Lambda (clave, id correcto, errores 502/503/404), reinicio del recordatorio |
| **Total** | **110** | |

Los servicios externos no se llaman en las pruebas: los correos van a una bandeja en memoria, las imágenes se guardan en memoria y `fetch` hacia la Lambda se reemplaza con `jest.spyOn`.

## 12. Despliegue

| Componente | Plataforma | Cómo se despliega |
|---|---|---|
| Backend | Render Web Service (`eventhub-utn-api`) | Automático en cada `git push` (Blueprint `render.yaml`, `rootDir: backend`) |
| Frontend | Render Static Site (`eventhub-utn-web`) | `npm run generate`; reglas: `/api/*` → backend, `/*` → `index.html` |
| Serverless | AWS (us-east-2) | `npx serverless deploy` desde `serverless/` (CloudFormation) |
| Base de datos | MongoDB Atlas | Clúster administrado |

## 13. Supuestos y limitaciones

- **Pagos:** las reservaciones se confirman sin pago. El precio es informativo y se muestra en colones.
- **Cancelación:** se permite hasta 24 horas antes del inicio (el enunciado no fija la condición).
- **Calificaciones:** solo quien asistió (entrada validada en el acceso).
- **SES en sandbox:** solo llegan correos a direcciones verificadas.
- **Render gratis:** el backend se suspende tras 15 minutos sin uso y tarda cerca de 1 minuto en despertar.
- **Recordatorios:** si el envío a una persona falla después de marcar el evento, ese correo no se reintenta. Se priorizó no duplicar; en producción se usaría una cola con reintentos.
- **Enlaces del reporte diario:** duran hasta 12 horas (los firma el rol temporal de Lambda). El organizador puede generar uno nuevo cuando quiera.