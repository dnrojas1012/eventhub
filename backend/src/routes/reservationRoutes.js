const { Router } = require('express');
const c = require('../controllers/reservationController');
const v = require('../validators/reservationValidators');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

const router = Router();

router.use(authenticate); // todas las rutas de reservaciones requieren sesión

// Reservar y cancelar: rol ATTENDEE (RF-03)
router.post('/', authorize('ATTENDEE'), validate(v.create), c.create);
router.post('/:id/cancel', authorize('ATTENDEE'), validate(v.cancel), c.cancel);
// ADMIN: todas las reservaciones del sistema (RF-09)
router.get('/', authorize('ADMIN'), validate(v.listAll), c.listAll);
// Historial propio. "/me" va ANTES de "/:id"
router.get('/me', validate(v.listMine), c.listMine);
// Detalle: el dueño, el organizador del evento o un ADMIN (se revisa en el servicio)
router.get('/:id', validate(v.idParam), c.getById);

module.exports = router;