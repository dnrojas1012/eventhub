const reportService = require('../services/reportService');

module.exports = {
  async organizer(req, res) {
    res.status(201).json({ data: await reportService.organizerReport(req.user, req.body) });
  },
};