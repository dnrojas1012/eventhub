const { Router } = require('express');
const c = require('../controllers/userController');
const v = require('../validators/userValidators');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

const router = Router();

// Todas las rutas de este archivo: primero autenticado, despues solo ADMIN
router.use(authenticate, authorize('ADMIN'));

router.get('/', validate(v.list), c.list);
router.patch('/:id/role', validate(v.changeRole), c.changeRole);
router.patch('/:id/status', validate(v.setActive), c.setActive);

module.exports = router;