// Recibe UNA imagen en el campo "image" (multipart/form-data) y la deja en memoria (req.file.buffer)
const multer = require('multer');

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
}).single('image');