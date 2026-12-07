// Controlador de autenticacion: traduce HTTP <-> authService
const crypto = require('crypto');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const authService = require('../services/authService');
const googleOAuthService = require('../services/googleOAuthService');

const REFRESH_COOKIE = 'eh_refresh';
const STATE_COOKIE = 'eh_oauth_state';

const cookieBase = () => ({
  httpOnly: true,
  secure: env.isProduction, // en produccion solo por HTTPS
  sameSite: env.isProduction ? 'none' : 'lax', // frontend y backend en dominios distintos en produccion
  path: '/api/auth',
});

function sendSession(res, status, session) {
  res.cookie(REFRESH_COOKIE, session.refreshToken, { ...cookieBase(), expires: session.refreshExpiresAt });
  res.status(status).json({ data: { user: session.user, accessToken: session.accessToken } });
}

module.exports = {
  async register(req, res) {
    const user = await authService.register(req.body);
    res.status(201).json({ data: { user }, message: 'Cuenta creada. Revise su correo para verificarla.' });
  },

  async verifyEmail(req, res) {
    await authService.verifyEmail(req.body.token);
    res.json({ message: 'Correo verificado. Ya puede iniciar sesión.' });
  },

  async resendVerification(req, res) {
    await authService.resendVerification(req.body.email);
    res.json({ message: 'Si la cuenta existe y no está verificada, se envió un nuevo correo.' });
  },

  async login(req, res) {
    sendSession(res, 200, await authService.login(req.body, req.get('user-agent')));
  },

  async refresh(req, res) {
    sendSession(res, 200, await authService.refresh(req.cookies[REFRESH_COOKIE], req.get('user-agent')));
  },

  async logout(req, res) {
    await authService.logout(req.cookies[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, cookieBase());
    res.status(204).end();
  },

  async forgotPassword(req, res) {
    await authService.forgotPassword(req.body.email);
    res.json({ message: 'Si el correo está registrado, recibirá un enlace para restablecer la contraseña.' });
  },

  async resetPassword(req, res) {
    await authService.resetPassword(req.body.token, req.body.password);
    res.json({ message: 'Contraseña actualizada. Inicie sesión con la nueva contraseña.' });
  },

  me(req, res) {
    res.json({ data: req.user });
  },

  googleStart(req, res) {
    const state = crypto.randomBytes(16).toString('hex');
    const url = googleOAuthService.getAuthUrl(state);
    res.cookie(STATE_COOKIE, state, { ...cookieBase(), maxAge: 10 * 60 * 1000, sameSite: 'lax' });
    res.redirect(url);
  },

  async googleCallback(req, res) {
    const { code, state } = req.query;
    const expected = req.cookies[STATE_COOKIE];
    res.clearCookie(STATE_COOKIE, { ...cookieBase(), sameSite: 'lax' });
    if (!code || !state || state !== expected) throw AppError.badRequest('Solicitud de Google inválida');
    const profile = await googleOAuthService.getProfileFromCode(code);
    const session = await authService.loginWithGoogle(profile, req.get('user-agent'));
    res.cookie(REFRESH_COOKIE, session.refreshToken, { ...cookieBase(), expires: session.refreshExpiresAt });
    res.redirect(`${env.FRONTEND_URL}/auth/google-callback`);
  },
};