const reviewService = require('../services/reviewService');

module.exports = {
  async listForEvent(req, res) {
    res.json(await reviewService.listForEvent(req.user, req.params.id, req.validated?.query || {}));
  },
  async create(req, res) {
    res.status(201).json({ data: await reviewService.create(req.user, req.params.id, req.body) });
  },
  async update(req, res) {
    res.json({ data: await reviewService.update(req.user, req.params.id, req.body) });
  },
  async remove(req, res) {
    await reviewService.remove(req.user, req.params.id);
    res.status(204).end();
  },
  async moderate(req, res) {
    res.json({ data: await reviewService.moderate(req.user, req.params.id, req.body) });
  },
};