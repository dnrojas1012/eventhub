// Punto central donde se montan las rutas de cada módulo bajo /api.
const { Router } = require('express');
const healthRoutes = require('./healthRoutes');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
// Etapa 4: router.use('/categories', categoryRoutes); router.use('/events', eventRoutes);

module.exports = router;