// Archivos en Amazon S3
const crypto = require('crypto');
const { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const env = require('../config/env');
const AppError = require('../utils/AppError');

const testFiles = new Map();
let s3;

function client() {
  if (!env.S3_BUCKET) throw new AppError(503, 'STORAGE_NOT_CONFIGURED', 'El almacenamiento de archivos no está configurado');
  s3 ??= new S3Client({ region: env.AWS_REGION });
  return s3;
}

// Detecta el tipo REAL por los primeros bytes del archivo
function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png', mime: 'image/png' };
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  return null;
}

async function uploadEventImage(eventId, buffer) {
  const type = detectImageType(buffer);
  if (!type) throw new AppError(400, 'INVALID_FILE_TYPE', 'La imagen debe ser JPG, PNG o WebP');
  // Nombre aleatorio: no se puede adivinar ni pisa archivos anteriores
  const key = `events/${eventId}/${crypto.randomBytes(8).toString('hex')}.${type.ext}`;
  if (env.isTest) {
    testFiles.set(key, buffer);
    return key;
  }
  await client().send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: buffer, ContentType: type.mime }));
  return key;
}

async function signedUrl(key) {
  if (!key) return null;
  if (env.isTest) return `https://test-bucket.local/${key}?firmada=1`;
  return getSignedUrl(client(), new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }), { expiresIn: env.SIGNED_URL_SECONDS });
}

// Borra la imagen anterior al reemplazarla. Si falla, no se cae la petición
async function deleteFile(key) {
  if (!key) return;
  if (env.isTest) {
    testFiles.delete(key);
    return;
  }
  try {
    await client().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
  } catch (err) {
    console.error(`No se pudo borrar ${key} de S3:`, err.message);
  }
}

module.exports = { uploadEventImage, signedUrl, deleteFile, detectImageType, testFiles };