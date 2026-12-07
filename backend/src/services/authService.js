// Logica de negocio de autenticacion
const bcrypt = require('bcryptjs');
const AppError = require('../utils/AppError');
const { randomToken, sha256 } = require('../utils/crypto');
const userRepository = require('../repositories/userRepository');
const tokenService = require('./tokenService');
const mailService = require('./mailService');

const BCRYPT_ROUNDS = 12;
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const VERIFY_HOURS = 1;
const RESET_MINUTES = 60;

async function issueSession(user, userAgent) {
  const accessToken = tokenService.signAccessToken(user);
  const refresh = await tokenService.createRefreshToken(user.id, userAgent);
  return { user, accessToken, refreshToken: refresh.token, refreshExpiresAt: refresh.expiresAt };
}

async function startEmailVerification(user) {
  const token = randomToken();
  await userRepository.updateById(user.id, {
    emailVerifyTokenHash: sha256(token),
    emailVerifyExpires: new Date(Date.now() + VERIFY_HOURS * 3600 * 1000),
  });
  await mailService.sendVerificationEmail(user, token);
}

async function register({ name, email, password }) {
  if (await userRepository.findByEmail(email)) throw AppError.conflict('Ya existe una cuenta con ese correo');
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  // Todos se registran como ATTENDEE: solo un ADMIN puede cambiar el rol
  const user = await userRepository.create({ name, email, passwordHash, role: 'ATTENDEE' });
  await startEmailVerification(user);
  return user;
}

async function verifyEmail(token) {
  const user = await userRepository.consumeEmailVerifyToken(sha256(token));
  if (!user) throw AppError.badRequest('El enlace de verificación es inválido o venció');
  return user;
}

async function resendVerification(email) {
  const user = await userRepository.findByEmail(email);
  if (user && !user.emailVerified && user.isActive) await startEmailVerification(user);
}

async function login({ email, password }, userAgent) {
  const user = await userRepository.findByEmailWithSecrets(email);
  const invalid = AppError.unauthorized('Correo o contraseña incorrectos');
  if (!user || !user.passwordHash) throw invalid;
  if (user.lockUntil && user.lockUntil > new Date()) {
    throw new AppError(423, 'ACCOUNT_LOCKED', `Cuenta bloqueada temporalmente por intentos fallidos. Intente en ${LOCK_MINUTES} minutos.`);
  }
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    const attempts = (user.failedLoginAttempts || 0) + 1;
    const update = { failedLoginAttempts: attempts };
    if (attempts >= MAX_FAILED_LOGINS) {
      update.failedLoginAttempts = 0;
      update.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
    }
    await userRepository.updateById(user.id, update);
    throw invalid;
  }
  if (!user.isActive) throw AppError.forbidden('La cuenta está desactivada');
  if (!user.emailVerified) throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Debe verificar su correo antes de iniciar sesión');
  await userRepository.updateById(user.id, { failedLoginAttempts: 0, $unset: { lockUntil: 1 } });
  return issueSession(user, userAgent);
}

async function refresh(refreshToken, userAgent) {
  const rotated = await tokenService.rotateRefreshToken(refreshToken, userAgent);
  const user = await userRepository.findById(rotated.userId);
  if (!user || !user.isActive) throw AppError.unauthorized('Sesión inválida');
  return { user, accessToken: tokenService.signAccessToken(user), refreshToken: rotated.token, refreshExpiresAt: rotated.expiresAt };
}

const logout = (refreshToken) => tokenService.revokeRefreshToken(refreshToken);

async function forgotPassword(email) {
  const user = await userRepository.findByEmail(email);
  if (!user || !user.isActive) return; // misma respuesta: no se revela si el correo existe
  const token = randomToken();
  await userRepository.updateById(user.id, {
    resetTokenHash: sha256(token),
    resetTokenExpires: new Date(Date.now() + RESET_MINUTES * 60 * 1000),
  });
  await mailService.sendPasswordResetEmail(user, token);
}

async function resetPassword(token, newPassword) {
  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  const user = await userRepository.consumeResetToken(sha256(token), passwordHash);
  if (!user) throw AppError.badRequest('El enlace para restablecer es inválido, venció o ya se usó');
  await tokenService.revokeAllSessions(user.id); // cierra las sesiones abiertas con la contraseña vieja
}

// Login con Google: busca por googleId; si no, por correo (vincula la cuenta); si no, la crea
async function loginWithGoogle({ googleId, email, name }, userAgent) {
  let user = await userRepository.findByGoogleId(googleId);
  if (!user) {
    const byEmail = await userRepository.findByEmail(email);
    user = byEmail
      ? await userRepository.updateById(byEmail.id, { googleId, emailVerified: true })
      : await userRepository.create({ name, email, googleId, emailVerified: true, role: 'ATTENDEE' });
  }
  if (!user.isActive) throw AppError.forbidden('La cuenta está desactivada');
  return issueSession(user, userAgent);
}

module.exports = { register, verifyEmail, resendVerification, login, refresh, logout, forgotPassword, resetPassword, loginWithGoogle };