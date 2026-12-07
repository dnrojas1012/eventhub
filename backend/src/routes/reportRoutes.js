const { Router } = require('express');
const c = require('../controllers/reportController');
const v = require('../validators/reportValidators');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

const router = Router();

// Genera el reporte PDF del organizador (lo hace la función serverless; aquí solo se autoriza y se reenvía)
router.post('/organizer', authenticate, authorize('ORGANIZER', 'ADMIN'), validate(v.organizer), c.organizer);

module.exports = router;