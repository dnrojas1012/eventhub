const categoryService = require('../services/categoryService');

module.exports = {
  async list(req, res) {
    // Las inactivas solo las pide el ADMIN
    const includeInactive = req.validated?.query?.includeInactive === 'true' && req.user?.role === 'ADMIN';
    res.json({ data: await categoryService.listCategories(includeInactive) });
  },
  async create(req, res) {
    res.status(201).json({ data: await categoryService.createCategory(req.body) });
  },
  async update(req, res) {
    res.json({ data: await categoryService.updateCategory(req.params.id, req.body) });
  },
  async remove(req, res) {
    await categoryService.deleteCategory(req.params.id);
    res.status(204).end();
  },
};