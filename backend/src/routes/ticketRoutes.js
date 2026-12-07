const { Router } = require('express');
const c = require('../controllers/ticketController');
const v = require('../validators/ticketValidators');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

const router = Router();

router.use(authenticate);

router.get('/me', validate(v.listMine), c.listMine); // "mis entradas"
// Validar en la entrada del evento: organizador (de ese evento, se revisa en el servicio) o ADMIN
router.post('/validate', authorize('ORGANIZER', 'ADMIN'), validate(v.validate), c.validate);
router.get('/:id', validate(v.idParam), c.getById);

module.exports = router;