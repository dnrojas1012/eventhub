const userService = require('../services/userService');

module.exports = {
  async list(req, res) {
    res.json(await userService.listUsers(req.validated?.query || {}));
  },
  async changeRole(req, res) {
    res.json({ data: await userService.changeRole(req.user.id, req.params.id, req.body.role) });
  },
  async setActive(req, res) {
    res.json({ data: await userService.setActive(req.user.id, req.params.id, req.body.isActive) });
  },
};