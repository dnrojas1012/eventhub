// Service: logica de negocio
const healthRepository = require('../repositories/healthRepository');

async function getStatus() {
  let database = 'down';
  try {
    database = (await healthRepository.pingDatabase()) ? 'up' : 'down';
  } catch {
    database = 'down';
  }
  return {
    status: database === 'up' ? 'ok' : 'degraded',
    database,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

module.exports = { getStatus };