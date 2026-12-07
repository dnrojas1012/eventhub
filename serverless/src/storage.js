// Guarda archivos en S3 y genera enlaces temporales para descargarlos
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const s3 = new S3Client({}); // en Lambda, la region y los permisos vienen solos
const BUCKET = process.env.REPORTS_BUCKET;

async function savePdf(key, buffer) {
  await s3.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    Body: buffer,
    ContentType: 'application/pdf',
  }));
}

// Enlace firmado: cualquiera con el enlace puede descargar, pero solo por 1 hora
async function downloadUrl(key, seconds = 3600) {
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: seconds });
}

module.exports = { savePdf, downloadUrl };