// Crea un PDF sencillo en memoria con pdf-lib
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

async function buildPdf(title, lines) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]); // tamaño A4 en puntos
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  page.drawText(title, { x: 50, y: 780, size: 20, font: bold, color: rgb(0.1, 0.1, 0.4) });
  let y = 740;
  for (const line of lines) {
    page.drawText(line, { x: 50, y, size: 12, font });
    y -= 20;
  }
  return Buffer.from(await pdf.save());
}

module.exports = { buildPdf };