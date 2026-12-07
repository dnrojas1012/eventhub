// Lee y VALIDA las variables de entorno al arrancar.
// Si falta una variable obligatoria, la app no arranca y dice cuál falta
// (es mejor fallar al inicio que fallar a mitad de una petición).
require('dotenv').config({ quiet: true });
const { z } = require('zod');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI es obligatoria'),
  // Orígenes (URLs del frontend) que pueden llamar a la API, separados por coma
  CORS_ORIGINS: z.string().default('http://localhost:3000'),

  // --- Autenticación (Etapa 3) ---
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET debe tener al menos 32 caracteres'),
  JWT_ACCESS_EXPIRES: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(7),
  // URL del frontend (para los enlaces de los correos) y URL pública de esta API (para Google)
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
  API_PUBLIC_URL: z.string().url().default('http://localhost:4000'),

  // --- Correo ---
  // console = solo muestra el correo en la terminal; ses = lo envía de verdad con Amazon SES
  MAIL_PROVIDER: z.enum(['console', 'ses']).default('console'),
  MAIL_FROM: z.string().optional(),
  AWS_REGION: z.string().default('us-east-2'),

  // --- Entradas (Etapa 6): clave para FIRMAR el contenido de los códigos QR ---
  TICKET_QR_SECRET: z.string().min(32, 'TICKET_QR_SECRET debe tener al menos 32 caracteres'),

  // --- Almacenamiento (Etapa 4): bucket S3 privado para imágenes de eventos ---
  // Si falta, subir imágenes responde 503 (el resto de la API funciona igual)
  S3_BUCKET: z.string().optional(),
  // Cuánto dura un enlace firmado para ver una imagen (segundos)
  SIGNED_URL_SECONDS: z.coerce.number().int().positive().default(3600),

  // --- Reportes (Etapa 9): función serverless detrás de API Gateway ---
  // URL completa que imprime "serverless deploy" (POST .../reports) y la clave interna x-api-key.
  // Si faltan, pedir un reporte responde 503 (el resto de la API funciona igual)
  REPORTS_API_URL: z.string().url().optional(),
  REPORTS_API_KEY: z.string().optional(),
  REPORTS_TIMEOUT_MS: z.coerce.number().int().positive().default(25000),

  // --- Google OAuth 2.0 (opcionales: si faltan, el login con Google responde 503) ---
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const faltantes = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n  ');
  console.error(`Configuración inválida en .env:\n  ${faltantes}`);
  process.exit(1);
}

const env = parsed.data;
env.CORS_ORIGINS = env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
env.isProduction = env.NODE_ENV === 'production';
env.isTest = env.NODE_ENV === 'test';

module.exports = env;