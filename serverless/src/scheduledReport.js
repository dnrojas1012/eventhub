// Funcion que EventBridge Scheduler ejecuta sola (cron)
const { buildPdf } = require('./pdf');
const { savePdf, downloadUrl } = require('./storage');
const { sendMail } = require('./mailer');

exports.handler = async () => {
  const now = new Date();
  console.log('Cron ejecutado automáticamente en', now.toISOString());

  const pdf = await buildPdf('EventHub - Reporte automático', [
    `Ejecutado por EventBridge Scheduler: ${now.toISOString()}`,
    'Nadie hizo clic: esta tarea corrió sola.',
  ]);

  const fileKey = `reports/cron/report-${now.getTime()}.pdf`;
  await savePdf(fileKey, pdf);
  const url = await downloadUrl(fileKey, 24 * 3600);

  await sendMail({
    to: process.env.MAIL_TO,
    subject: `EventHub: reporte automático ${now.toISOString()}`,
    html: `<p>El cron de EventHub se ejecutó a las ${now.toISOString()}.</p>
           <p><a href="${url}">Descargar el reporte (enlace válido por 24 horas)</a></p>`,
  });

  console.log('Reporte guardado en', fileKey, 'y correo enviado a', process.env.MAIL_TO);
  return { ok: true, key: fileKey };
};