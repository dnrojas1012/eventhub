const dashboardService = require('../services/dashboardService');

module.exports = {
  async organizer(req, res) {
    res.json({ data: await dashboardService.organizer(req.user, req.validated?.query || {}) });
  },
  async admin(req, res) {
    res.json({ data: await dashboardService.admin() });
  },
};