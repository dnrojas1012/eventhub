// Entradas digitales con QR (RF-06).
// El QR NO contiene datos personales: contiene "EH1.<idDeLaEntrada>.<firma>".
// La firma es un HMAC-SHA256 con TICKET_QR_SECRET (solo el servidor la conoce):
// nadie puede fabricar un QR válido inventando un id, y si alguien cambia un carácter, la firma deja de coincidir.
const crypto = require('crypto');
const QRCode = require('qrcode');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const ticketRepository = require('../repositories/ticketRepository');
const eventRepository = require('../repositories/eventRepository');
const { canManageEvent } = require('../utils/permissions');
const { getPagination, paginated } = require('../utils/pagination');

const PREFIX = 'EH1';
const sign = (ticketId) => crypto.createHmac('sha256', env.TICKET_QR_SECRET).update(ticketId).digest('base64url');

function qrPayload(ticketId) {
  return `${PREFIX}.${ticketId}.${sign(ticketId)}`;
}

// Devuelve el id de la entrada si el texto del QR es auténtico; si no, null
function verifyPayload(payload) {
  const parts = String(payload).trim().split('.');
  if (parts.length !== 3 || parts[0] !== PREFIX || !/^[a-f0-9]{24}$/.test(parts[1])) return null;
  const expected = Buffer.from(sign(parts[1]));
  const received = Buffer.from(parts[2]);
  // timingSafeEqual: compara sin revelar por el tiempo de respuesta cuántos caracteres coinciden
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) return null;
  return parts[1];
}

// Código legible: "EH-" + 8 caracteres sin letras confusas (sin 0/O ni 1/I)
function newCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  return `EH-${Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')}`;
}

// La llama reservationService DENTRO de la transacción de la reservación
function issue({ reservation, session }) {
  return ticketRepository.create({
    code: newCode(),
    reservation: reservation.id,
    event: reservation.event,
    user: reservation.user,
  }, session);
}

async function listMine(user, query) {
  const pg = getPagination(query);
  const { items, total } = await ticketRepository.listByUser(user.id, { status: query.status, ...pg });
  return paginated(items.map((t) => t.toJSON()), total, pg);
}

// Detalle: el dueño recibe además la imagen del QR (data URL PNG lista para <img src="...">)
async function getTicket(user, id) {
  const ticket = await ticketRepository.findByIdPopulated(id);
  if (!ticket) throw AppError.notFound('Entrada no encontrada');
  const isOwner = ticket.user._id.toString() === user.id;
  if (!isOwner && !canManageEvent(user, ticket.event)) throw AppError.notFound('Entrada no encontrada');
  const json = ticket.toJSON();
  if (isOwner && ticket.status === 'VALID') {
    json.qrPayload = qrPayload(ticket.id);
    json.qrImage = await QRCode.toDataURL(json.qrPayload, { errorCorrectionLevel: 'M', margin: 2, width: 300 });
  }
  return json;
}

// Módulo de validación en la entrada del evento (organizador del evento o ADMIN)
async function validate(user, payload) {
  const ticketId = verifyPayload(payload);
  if (!ticketId) throw new AppError(400, 'INVALID_QR', 'El código QR no es válido');

  const ticket = await ticketRepository.findById(ticketId);
  if (!ticket) throw new AppError(400, 'INVALID_QR', 'El código QR no es válido');
  const event = await eventRepository.findById(ticket.event);
  if (!canManageEvent(user, event)) throw AppError.forbidden('Solo el organizador de este evento puede validar sus entradas');
  if (event.status === 'CANCELLED') throw new AppError(409, 'EVENT_CANCELLED', 'El evento fue cancelado');
  if (ticket.status === 'CANCELLED') throw new AppError(409, 'TICKET_CANCELLED', 'La entrada fue cancelada');

  const used = await ticketRepository.markUsedIfValid(ticketId, user.id);
  if (!used) {
    const current = await ticketRepository.findById(ticketId);
    throw new AppError(409, 'TICKET_ALREADY_USED', 'Esta entrada ya fue utilizada', [{ usedAt: current.usedAt }]);
  }
  return used.toJSON();
}

module.exports = { issue, listMine, getTicket, validate, qrPayload, verifyPayload };