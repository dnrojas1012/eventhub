// Funcion serverless llamada por HTTP a traves de API Gateway
const { buildPdf } = require('./pdf');
const { savePdf, downloadUrl } = require('./storage');

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  // 1. Recibir la solicitud: solo el backend conoce esta clave
  const key = event.headers?.['x-api-key'];
  if (!key || key !== process.env.INTERNAL_API_KEY) {
    return json(401, { error: 'No autorizado' });
  }

  let input = {};
  try {
    input = event.body ? JSON.parse(event.body) : {};
  } catch {
    return json(400, { error: 'El cuerpo debe ser JSON válido' });
  }

  // 2 y 3. Obtener y procesar datos
  const now = new Date();
  const lines = [
    `Generado: ${now.toISOString()}`,
    `Solicitado por: ${input.requestedBy || 'sin indicar'}`,
    'Prueba de concepto: API Gateway -> Lambda -> S3',
  ];

  // 4. Generar el documento
  const pdf = await buildPdf('EventHub - Reporte de prueba', lines);

  // 5. Guardarlo en S3
  const fileKey = `reports/poc/report-${now.getTime()}.pdf`;
  await savePdf(fileKey, pdf);

  // 6. Devolver como consultarlo
  return json(201, { key: fileKey, url: await downloadUrl(fileKey), expiresInSeconds: 3600 });
};