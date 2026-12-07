// Punto central donde se montan las rutas de cada modulo bajo /api
const { Router } = require('express');
const healthRoutes = require('./healthRoutes');

const router = Router();

router.use('/health', healthRoutes);
// Etapa 3: router.use('/auth', authRoutes);
// Etapa 4: router.use('/categories', categoryRoutes); router.use('/events', eventRoutes);

module.exports = router;