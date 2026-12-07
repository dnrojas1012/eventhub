// Arma el PDF del reporte con pdf-lib (librería 100 % JavaScript, sin programas externos).
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

const TZ = 'America/Costa_Rica';
const fmtDate = (d) => new Date(d).toLocaleString('es-CR', { timeZone: TZ, dateStyle: 'medium', timeStyle: 'short' });

// Las fuentes estándar del PDF solo traen caracteres latinos (sí tildes y ñ).
// Cualquier otro símbolo (emoji, flechas) se reemplaza para que pdf-lib no falle.
const safe = (text) => String(text ?? '')
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-')
  .replace(/[^\x20-\x7E\xA0-\xFF]/gu, '?');

// Recorta un texto para que quepa en el ancho de su columna
function fit(text, font, size, width) {
  let t = safe(text);
  if (font.widthOfTextAtSize(t, size) <= width) return t;
  while (t.length > 1 && font.widthOfTextAtSize(`${t}...`, size) > width) t = t.slice(0, -1);
  return `${t}...`;
}

const COLUMNS = [
  { title: 'Evento', width: 150, value: (r) => r.title },
  { title: 'Fecha', width: 95, value: (r) => fmtDate(r.startDate) },
  { title: 'Estado', width: 62, value: (r) => r.status },
  { title: 'Ocupación', width: 62, value: (r) => `${r.taken}/${r.capacity} (${r.occupancyPct}%)` },
  { title: 'Confirm.', width: 42, value: (r) => r.confirmed },
  { title: 'Cancel.', width: 38, value: (r) => r.cancelled },
  { title: 'Asist.', width: 32, value: (r) => r.used },
  { title: 'Calif.', width: 40, value: (r) => r.rating },
];

async function buildReportPdf(report, title = 'EventHub - Reporte del organizador') {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const blue = rgb(0.1, 0.1, 0.4);
  let page;
  let y;

  const newPage = () => {
    page = pdf.addPage([595, 842]); // A4 en puntos
    y = 790;
  };
  const text = (t, x, size = 11, f = font, color = rgb(0, 0, 0)) => page.drawText(safe(t), { x, y, size, font: f, color });

  newPage();
  text(title, 50, 18, bold, blue);
  y -= 26;
  text(`Organizador: ${report.organizer.name}`, 50);
  y -= 16;
  text(`Generado: ${fmtDate(report.generatedAt)} (hora de Costa Rica)`, 50, 10);
  y -= 30;

  // Resumen
  const s = report.summary;
  text('Resumen', 50, 14, bold, blue);
  y -= 20;
  for (const line of [
    `Eventos creados: ${s.events}   |   Publicados: ${s.published}   |   Próximos: ${s.upcoming}`,
    `Reservaciones confirmadas: ${s.confirmed}   |   Canceladas: ${s.cancelled}   |   Nuevas en las últimas 24 h: ${s.newLast24h}`,
    `Asistentes que ingresaron (entradas validadas): ${s.ticketsUsed}`,
    `Ocupación de los eventos publicados: ${s.occupancyPct}%`,
  ]) {
    text(line, 50, 10);
    y -= 15;
  }
  y -= 20;

  // Tabla de eventos (con salto de página si no cabe)
  text('Detalle por evento', 50, 14, bold, blue);
  y -= 22;
  const header = () => {
    let x = 40;
    for (const c of COLUMNS) {
      text(c.title, x, 8, bold);
      x += c.width;
    }
    y -= 4;
    page.drawLine({ start: { x: 40, y }, end: { x: 561, y }, thickness: 0.5 });
    y -= 12;
  };
  header();
  if (!report.events.length) text('Todavía no tiene eventos.', 40, 9);
  for (const row of report.events) {
    if (y < 60) {
      newPage();
      header();
    }
    let x = 40;
    for (const c of COLUMNS) {
      page.drawText(fit(c.value(row), font, 8, c.width - 4), { x, y, size: 8, font });
      x += c.width;
    }
    y -= 14;
  }

  return Buffer.from(await pdf.save());
}

module.exports = { buildReportPdf, fmtDate };