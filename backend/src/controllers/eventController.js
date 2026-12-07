const eventService = require('../services/eventService');

module.exports = {
  async listPublic(req, res) {
    res.json(await eventService.listPublic(req.validated?.query || {}));
  },
  async listManage(req, res) {
    res.json(await eventService.listManage(req.user, req.validated?.query || {}));
  },
  async getById(req, res) {
    res.json({ data: await eventService.getEvent(req.params.id, req.user) });
  },
  async create(req, res) {
    res.status(201).json({ data: await eventService.createEvent(req.user, req.body) });
  },
  async update(req, res) {
    res.json({ data: await eventService.updateEvent(req.user, req.params.id, req.body) });
  },
  async publish(req, res) {
    res.json({ data: await eventService.publishEvent(req.user, req.params.id) });
  },
  async cancel(req, res) {
    res.json({ data: await eventService.cancelEvent(req.user, req.params.id, req.body.reason) });
  },
  async uploadImage(req, res) {
    res.json({ data: await eventService.setImage(req.user, req.params.id, req.file) });
  },
};