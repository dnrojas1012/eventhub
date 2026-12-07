// Reglas de negocio de reservaciones (RF-05).
const AppError = require('../utils/AppError');
const withTransaction = require('../utils/transaction');
const reservationRepository = require('../repositories/reservationRepository');
const ticketRepository = require('../repositories/ticketRepository');
const ticketService = require('./ticketService');
const eventRepository = require('../repositories/eventRepository');
const mailService = require('./mailService');
const notify = require('../utils/notify');
const { canManageEvent: canManage } = require('../utils/permissions');
const { getPagination, paginated } = require('../utils/pagination');

const CANCEL_HOURS_BEFORE = 24; // el asistente cancela hasta 24 h antes del inicio

class NoSpotTaken extends Error {}

// Si no se pudo tomar el espacio, averigua el motivo para dar un mensaje claro
async function explainUnavailable(eventId) {
  const event = await eventRepository.findById(eventId);
  if (!event || event.status === 'DRAFT') return AppError.notFound('Evento no encontrado');
  if (event.status === 'CANCELLED') return new AppError(409, 'EVENT_CANCELLED', 'El evento fue cancelado');
  if (event.isFinished) return new AppError(409, 'EVENT_FINISHED', 'El evento ya finalizó');
  return new AppError(409, 'SOLD_OUT', 'No quedan espacios disponibles');
}

async function reserve(user, eventId) {
  let reservation;
  let ticket;
  try {
    // TRANSACCIÓN: restar el espacio, crear la reservación y emitir la entrada van juntos.
    // Si algo falla (ej. ya tenía una reservación), todo se deshace, incluso la resta del espacio.
    await withTransaction(async (session) => {
      const event = await eventRepository.takeSpot(eventId, session);
      if (!event) throw new NoSpotTaken();
      reservation = await reservationRepository.create({ event: eventId, user: user.id }, session);
      ticket = await ticketService.issue({ reservation, session }); // RF-06: cada reservación genera su entrada
    });
  } catch (err) {
    if (err instanceof NoSpotTaken) throw await explainUnavailable(eventId);
    if (err.code === 11000) throw new AppError(409, 'ALREADY_RESERVED', 'Ya tiene una reservación activa para este evento');
    throw err;
  }
  const full = await reservationRepository.findByIdPopulated(reservation.id);
  await notify(() => mailService.sendReservationConfirmed(full.user, full.event, full, ticket));
  return { ...full.toJSON(), ticket: { id: ticket.id, code: ticket.code } };
}

async function cancel(user, reservationId, reason) {
  const reservation = await reservationRepository.findById(reservationId);
  // Solo el dueño cancela su reservación; para los demás "no existe"
  if (!reservation || reservation.user.toString() !== user.id) throw AppError.notFound('Reservación no encontrada');
  if (reservation.status === 'CANCELLED') throw AppError.conflict('La reservación ya está cancelada');

  const event = await eventRepository.findById(reservation.event);
  if (event.isFinished) throw new AppError(409, 'EVENT_FINISHED', 'El evento ya finalizó');
  const hoursLeft = (event.startDate - Date.now()) / 3600000;
  if (hoursLeft < CANCEL_HOURS_BEFORE) {
    throw new AppError(409, 'CANCELLATION_WINDOW_CLOSED', `Solo se puede cancelar hasta ${CANCEL_HOURS_BEFORE} horas antes del inicio del evento`);
  }

  // TRANSACCIÓN: cancelar la reservación y devolver el espacio van juntos
  await withTransaction(async (session) => {
    const cancelled = await reservationRepository.cancelIfConfirmed(reservationId, { cancelledBy: 'ATTENDEE', cancelReason: reason }, session);
    if (!cancelled) throw AppError.conflict('La reservación ya está cancelada');
    await eventRepository.releaseSpot(event.id, session);
    await ticketRepository.cancelByReservation(reservationId, session); // la entrada deja de servir
  });
  const full = await reservationRepository.findByIdPopulated(reservationId);
  await notify(() => mailService.sendReservationCancelled(full.user, full.event));
  return full.toJSON();
}

async function listMine(user, query) {
  const pg = getPagination(query);
  const { items, total } = await reservationRepository.listByUser(user.id, { status: query.status, ...pg });
  return paginated(items.map((r) => r.toJSON()), total, pg);
}

// La ve: el dueño, el organizador del evento o un ADMIN
async function getReservation(user, id) {
  const reservation = await reservationRepository.findByIdPopulated(id);
  if (!reservation) throw AppError.notFound('Reservación no encontrada');
  const isOwner = reservation.user._id.toString() === user.id;
  if (!isOwner && !canManage(user, reservation.event)) throw AppError.notFound('Reservación no encontrada');
  return reservation.toJSON();
}

// Organizador (de ESE evento) o ADMIN: quiénes reservaron
async function listForEvent(user, eventId, query) {
  const event = await eventRepository.findById(eventId);
  if (!event) throw AppError.notFound('Evento no encontrado');
  if (!canManage(user, event)) throw AppError.forbidden('Solo el organizador del evento o un administrador pueden ver sus reservaciones');
  const pg = getPagination(query);
  const { items, total } = await reservationRepository.listByEvent(eventId, { status: query.status, ...pg });
  return paginated(items.map((r) => r.toJSON()), total, pg);
}

// ADMIN (RF-09): todas las reservaciones del sistema, con filtros
async function listAll(query) {
  const pg = getPagination(query);
  const { items, total } = await reservationRepository.listAll({ status: query.status, event: query.event, ...pg });
  return paginated(items.map((r) => r.toJSON()), total, pg);
}

module.exports = { reserve, cancel, listMine, getReservation, listForEvent, listAll, CANCEL_HOURS_BEFORE };