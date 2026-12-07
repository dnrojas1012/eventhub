const { Router } = require('express');
const c = require('../controllers/eventController');
const reservationController = require('../controllers/reservationController');
const reservationValidators = require('../validators/reservationValidators');
const reviewController = require('../controllers/reviewController');
const reviewValidators = require('../validators/reviewValidators');
const v = require('../validators/eventValidators');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const optionalAuth = require('../middlewares/optionalAuth');
const authorize = require('../middlewares/authorize');
const uploadImage = require('../middlewares/uploadImage');

const router = Router();
const manager = [authenticate, authorize('ORGANIZER', 'ADMIN')];

// Públicas
router.get('/', validate(v.listPublic), c.listPublic);
// "/manage" va ANTES de "/:id"; si no, Express creería que "manage" es un id
router.get('/manage', ...manager, validate(v.listManage), c.listManage);
router.get('/:id', optionalAuth, validate(v.idParam), c.getById);

// Organizador (sus eventos) o administrador (todos). La regla "solo los suyos" está en el servicio.
router.post('/', ...manager, validate(v.create), c.create);
router.patch('/:id', ...manager, validate(v.update), c.update);
router.post('/:id/publish', ...manager, validate(v.idParam), c.publish);
router.post('/:id/cancel', ...manager, validate(v.cancel), c.cancel);
router.put('/:id/image', ...manager, validate(v.idParam), uploadImage, c.uploadImage);
// Reservaciones de un evento (RF-03: el organizador "consulta reservaciones")
router.get('/:id/reservations', ...manager, validate(reservationValidators.listForEvent), reservationController.listForEvent);

// Reseñas del evento: listar es público; crear, solo un ATTENDEE que asistió (se revisa en el servicio)
router.get('/:id/reviews', optionalAuth, validate(reviewValidators.listForEvent), reviewController.listForEvent);
router.post('/:id/reviews', authenticate, authorize('ATTENDEE'), validate(reviewValidators.create), reviewController.create);

module.exports = router;