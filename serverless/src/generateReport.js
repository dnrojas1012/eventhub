// Función serverless llamada por HTTP a través de API Gateway: POST /reports (RC-02).
// Flujo del enunciado: recibir solicitud -> obtener datos -> procesar -> generar documento
// -> guardarlo en S3 -> devolver el enlace.
const { getDb } = require('./db');
const { organizerReport } = require('./stats');
const { buildReportPdf } = require('./pdf');
const { savePdf, downloadUrl } = require('./storage');

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  // 1. Recibir la solicitud: solo el backend conoce esta clave
  const key = event.headers?.['x-api-key'];
  if (!key || key !== process.env.INTERNAL_API_KEY) return json(401, { error: 'No autorizado' });

  let input;
  try {
    input = event.body ? JSON.parse(event.body) : {};
  } catch {
    return json(400, { error: 'El cuerpo debe ser JSON válido' });
  }
  if (!/^[a-f0-9]{24}$/.test(input.organizerId || '')) return json(400, { error: 'organizerId inválido' });

  try {
    // 2 y 3. Obtener los datos de MongoDB y calcular las estadísticas
    const db = await getDb();
    const report = await organizerReport(db, input.organizerId);
    if (!report) return json(404, { error: 'Organizador no encontrado' });

    // 4. Generar el documento
    const pdf = await buildReportPdf(report);

    // 5. Guardarlo en S3 (carpeta por organizador)
    const fileKey = `reports/organizers/${input.organizerId}/report-${Date.now()}.pdf`;
    await savePdf(fileKey, pdf);
    console.log('Reporte generado', fileKey, 'pedido por', input.requestedBy || 'sin indicar');

    // 6. Devolver cómo consultarlo (enlace firmado que vence en 1 hora)
    return json(201, { key: fileKey, url: await downloadUrl(fileKey), expiresInSeconds: 3600, summary: report.summary });
  } catch (err) {
    console.error('Error generando el reporte:', err);
    return json(500, { error: 'No se pudo generar el reporte' });
  }
};