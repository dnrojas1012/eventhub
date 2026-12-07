const { Router } = require('express');
const c = require('../controllers/authController');
const v = require('../validators/authValidators');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const { authLimiter } = require('../middlewares/rateLimiters');

const router = Router();

router.post('/register', authLimiter, validate(v.register), c.register);
router.post('/verify-email', validate(v.verifyEmail), c.verifyEmail);
router.post('/resend-verification', authLimiter, validate(v.emailOnly), c.resendVerification);
router.post('/login', authLimiter, validate(v.login), c.login);
router.post('/refresh', c.refresh);
router.post('/logout', c.logout);
router.post('/forgot-password', authLimiter, validate(v.emailOnly), c.forgotPassword);
router.post('/reset-password', authLimiter, validate(v.resetPassword), c.resetPassword);
router.get('/me', authenticate, c.me);
router.get('/google', c.googleStart);
router.get('/google/callback', c.googleCallback);

module.exports = router;