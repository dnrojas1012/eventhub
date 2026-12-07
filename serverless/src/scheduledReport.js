// Tarea programada (RC-04): EventBridge Scheduler la ejecuta TODOS LOS DÍAS a las 11:00 p. m.
// (hora de Costa Rica). Nadie la llama por HTTP. Para cada organizador:
// consulta eventos y reservaciones -> calcula estadísticas -> genera el PDF -> lo guarda en S3
// -> le envía un correo con el enlace.
const { getDb } = require('./db');
const { organizerReport } = require('./stats');
const { buildReportPdf } = require('./pdf');
const { savePdf, downloadUrl } = require('./storage');
const { sendMail } = require('./mailer');

const TZ = 'America/Costa_Rica';

exports.handler = async () => {
  const now = new Date();
  const day = now.toLocaleDateString('en-CA', { timeZone: TZ }); // AAAA-MM-DD en hora de Costa Rica
  console.log('Cron del reporte diario ejecutado automáticamente:', now.toISOString());

  const db = await getDb();
  // Organizadores que tienen al menos un evento
  const organizerIds = await db.collection('events').distinct('organizer');
  const organizers = await db.collection('users')
    .find({ _id: { $in: organizerIds }, isActive: { $ne: false } }, { projection: { name: 1, email: 1 } })
    .toArray();

  let sent = 0;
  let failed = 0;
  for (const organizer of organizers) {
    // Si falla uno (ej. correo no verificado en SES sandbox), se registra y se sigue con los demás
    try {
      const report = await organizerReport(db, organizer._id, now);
      const pdf = await buildReportPdf(report, `EventHub - Reporte diario ${day}`);
      const fileKey = `reports/daily/${day}/${organizer._id}.pdf`;
      await savePdf(fileKey, pdf);
      const url = await downloadUrl(fileKey, 12 * 3600);
      const s = report.summary;

      await sendMail({
        to: organizer.email,
        subject: `EventHub: su reporte diario del ${day}`,
        html: `<p>Hola ${organizer.name}:</p>
               <p>Este es el resumen de sus eventos al ${day}:</p>
               <ul>
                 <li>Eventos publicados: ${s.published} (próximos: ${s.upcoming})</li>
                 <li>Reservaciones confirmadas: ${s.confirmed} (nuevas en las últimas 24 h: ${s.newLast24h})</li>
                 <li>Ocupación: ${s.occupancyPct}%</li>
               </ul>
               <p><a href="${url}">Descargar el reporte en PDF</a> (enlace temporal, hasta 12 horas).
               Puede generar uno nuevo cuando quiera desde EventHub.</p>`,
      });
      sent += 1;
      console.log('Reporte diario guardado en', fileKey);
    } catch (err) {
      failed += 1;
      console.error(`No se pudo enviar el reporte del organizador ${organizer._id}:`, err.message);
    }
  }

  console.log(`Reporte diario terminado: ${organizers.length} organizadores, ${sent} enviados, ${failed} con error`);
  return { organizers: organizers.length, sent, failed };
};