// Controller: recibe la peticion HTTP, llama al service y arma la respuesta
const healthService = require('../services/healthService');

async function getHealth(req, res) {
  const data = await healthService.getStatus();
  res.status(data.status === 'ok' ? 200 : 503).json({ data });
}

module.exports = { getHealth };