// Reportes PDF (RC-02). El backend NO genera el PDF: le pide el trabajo a la función serverless
// a través de API Gateway (POST /reports), autenticándose con la clave interna x-api-key.
// La función consulta MongoDB, arma el PDF, lo guarda en S3 y devuelve un enlace firmado temporal.
const env = require('../config/env');
const AppError = require('../utils/AppError');

// El ORGANIZER solo pide su propio reporte; el ADMIN puede pedir el de cualquier organizador
async function organizerReport(user, body = {}) {
  const organizerId = user.role === 'ADMIN' && body.organizerId ? body.organizerId : user.id;
  if (!env.REPORTS_API_URL || !env.REPORTS_API_KEY) {
    throw new AppError(503, 'REPORTS_NOT_CONFIGURED', 'El servicio de reportes no está configurado');
  }

  let response;
  try {
    response = await fetch(env.REPORTS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': env.REPORTS_API_KEY },
      body: JSON.stringify({ organizerId, requestedBy: user.id }),
      // Si la función tarda demasiado, se corta la espera en vez de dejar la petición colgada
      signal: AbortSignal.timeout(env.REPORTS_TIMEOUT_MS),
    });
  } catch (err) {
    console.error('No se pudo contactar el servicio de reportes:', err.message);
    throw new AppError(502, 'REPORT_SERVICE_UNAVAILABLE', 'No se pudo contactar el servicio de reportes');
  }

  const payload = await response.json().catch(() => ({}));
  if (response.status === 404) throw AppError.notFound('Organizador no encontrado');
  if (!response.ok) {
    // El detalle técnico queda en el log; al cliente no se le muestra
    console.error(`El servicio de reportes respondió ${response.status}:`, payload);
    throw new AppError(502, 'REPORT_SERVICE_ERROR', 'El servicio de reportes no pudo generar el documento');
  }

  return {
    organizerId,
    key: payload.key,
    url: payload.url,
    expiresInSeconds: payload.expiresInSeconds,
    summary: payload.summary,
  };
}

module.exports = { organizerReport };