// Google OAuth
const { OAuth2Client } = require('google-auth-library');
const env = require('../config/env');
const AppError = require('../utils/AppError');

const redirectUri = () => `${env.API_PUBLIC_URL}/api/auth/google/callback`;

function getClient() {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new AppError(503, 'GOOGLE_NOT_CONFIGURED', 'El inicio de sesión con Google no está configurado');
  }
  return new OAuth2Client(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, redirectUri());
}

function getAuthUrl(state) {
  return getClient().generateAuthUrl({ scope: ['openid', 'email', 'profile'], state, prompt: 'select_account' });
}

async function getProfileFromCode(code) {
  const client = getClient();
  const { tokens } = await client.getToken(code);
  const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: env.GOOGLE_CLIENT_ID });
  const p = ticket.getPayload();
  if (!p.email_verified) throw AppError.forbidden('El correo de Google no está verificado');
  return { googleId: p.sub, email: p.email, name: p.name || p.email.split('@')[0] };
}

module.exports = { getAuthUrl, getProfileFromCode };