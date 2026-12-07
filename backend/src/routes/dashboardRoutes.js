const { Router } = require('express');
const { z } = require('zod');
const c = require('../controllers/dashboardController');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

const router = Router();
const organizerQuery = { query: z.object({ organizerId: z.string().regex(/^[a-f0-9]{24}$/, 'Id inválido').optional() }) };

router.use(authenticate);
router.get('/organizer', authorize('ORGANIZER', 'ADMIN'), validate(organizerQuery), c.organizer);
router.get('/admin', authorize('ADMIN'), c.admin);

module.exports = router;