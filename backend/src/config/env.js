// Lee y valida las variables de entorno al arrancar
require('dotenv').config({ quiet: true });
const { z } = require('zod');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI es obligatoria'),
  // Origenes (urls del frontend) que pueden llamar a la API
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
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

module.exports = env;