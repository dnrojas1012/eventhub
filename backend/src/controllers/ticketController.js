const ticketService = require('../services/ticketService');

module.exports = {
  async listMine(req, res) {
    res.json(await ticketService.listMine(req.user, req.validated?.query || {}));
  },
  async getById(req, res) {
    res.json({ data: await ticketService.getTicket(req.user, req.params.id) });
  },
  async validate(req, res) {
    res.json({ data: await ticketService.validate(req.user, req.body.qr), message: 'Entrada válida. Acceso permitido.' });
  },
};