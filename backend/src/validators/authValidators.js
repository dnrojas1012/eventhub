const { z } = require('zod');

const email = z.string().trim().toLowerCase().email('Correo inválido');
// Contraseña fuerte: 8+ caracteres con mayúscula, minúscula y número
const password = z.string()
  .min(8, 'Mínimo 8 caracteres')
  .max(72, 'Máximo 72 caracteres') // bcrypt solo usa los primeros 72 bytes
  .regex(/[A-Z]/, 'Debe tener una mayúscula')
  .regex(/[a-z]/, 'Debe tener una minúscula')
  .regex(/[0-9]/, 'Debe tener un número');
const token = z.string().regex(/^[a-f0-9]{64}$/, 'Token inválido');

module.exports = {
  register: { body: z.object({ name: z.string().trim().min(2).max(80), email, password }) },
  login: { body: z.object({ email, password: z.string().min(1, 'La contraseña es obligatoria') }) },
  emailOnly: { body: z.object({ email }) },
  verifyEmail: { body: z.object({ token }) },
  resetPassword: { body: z.object({ token, password }) },
};