const reservationService = require('../services/reservationService');

module.exports = {
  async create(req, res) {
    res.status(201).json({ data: await reservationService.reserve(req.user, req.body.eventId) });
  },
  async cancel(req, res) {
    res.json({ data: await reservationService.cancel(req.user, req.params.id, req.body?.reason) });
  },
  async listMine(req, res) {
    res.json(await reservationService.listMine(req.user, req.validated?.query || {}));
  },
  async getById(req, res) {
    res.json({ data: await reservationService.getReservation(req.user, req.params.id) });
  },
  async listAll(req, res) {
    res.json(await reservationService.listAll(req.validated?.query || {}));
  },
  async listForEvent(req, res) {
    res.json(await reservationService.listForEvent(req.user, req.params.id, req.validated?.query || {}));
  },
};