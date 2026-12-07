// Utilidades de tokens aleatorios
const crypto = require('crypto');

const randomToken = () => crypto.randomBytes(32).toString('hex'); // 64 caracteres
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

module.exports = { randomToken, sha256 };