// Rutas de una reseña ya creada: /api/reviews/:id
// (Crear y listar están en eventRoutes: /api/events/:id/reviews)
const { Router } = require('express');
const c = require('../controllers/reviewController');
const v = require('../validators/reviewValidators');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

const router = Router();

router.use(authenticate);

router.patch('/:id', validate(v.update), c.update); // el autor
router.delete('/:id', validate(v.idParam), c.remove); // el autor o un ADMIN
router.patch('/:id/moderation', authorize('ADMIN'), validate(v.moderate), c.moderate);

module.exports = router;