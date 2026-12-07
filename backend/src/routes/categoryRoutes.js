const { Router } = require('express');
const c = require('../controllers/categoryController');
const v = require('../validators/categoryValidators');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const optionalAuth = require('../middlewares/optionalAuth');
const authorize = require('../middlewares/authorize');

const router = Router();
const admin = [authenticate, authorize('ADMIN')];

router.get('/', optionalAuth, validate(v.list), c.list); // público
router.post('/', ...admin, validate(v.create), c.create);
router.patch('/:id', ...admin, validate(v.update), c.update);
router.delete('/:id', ...admin, validate(v.remove), c.remove);

module.exports = router;