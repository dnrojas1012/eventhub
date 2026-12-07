// Reglas de negocio de eventos (RF-04). No conoce req ni res.
const AppError = require('../utils/AppError');
const eventRepository = require('../repositories/eventRepository');
const categoryRepository = require('../repositories/categoryRepository');
const reservationRepository = require('../repositories/reservationRepository');
const ticketRepository = require('../repositories/ticketRepository');
const storageService = require('./storageService');
const mailService = require('./mailService');
const notify = require('../utils/notify');
const withTransaction = require('../utils/transaction');
const { canManageEvent: canManage } = require('../utils/permissions');
const { getPagination, paginated } = require('../utils/pagination');

// Respuesta al cliente: el JSON del evento + una URL firmada (temporal) para ver la imagen
async function toDTO(event) {
  const json = event.toJSON();
  json.imageUrl = await storageService.signedUrl(event.imageKey);
  return json;
}

async function loadManageable(user, id) {
  const event = await eventRepository.findById(id);
  if (!event) throw AppError.notFound('Evento no encontrado');
  if (!canManage(user, event)) throw AppError.forbidden('Solo el organizador del evento o un administrador pueden modificarlo');
  return event;
}

async function assertActiveCategory(categoryId) {
  const category = await categoryRepository.findById(categoryId);
  if (!category || !category.isActive) throw AppError.badRequest('La categoría no existe o está inactiva');
}

async function listPage(filters, query) {
  const pg = getPagination(query);
  const { items, total } = await eventRepository.list(filters, pg);
  return paginated(await Promise.all(items.map(toDTO)), total, pg);
}

// Catálogo público: solo publicados y, salvo que se pida, solo los que no han terminado
function listPublic(query) {
  return listPage({ ...query, status: 'PUBLISHED', onlyUpcoming: !query.includePast }, query);
}

// Panel de gestión: el ORGANIZER ve los suyos (todos los estados); el ADMIN ve todos
function listManage(user, query) {
  const organizer = user.role === 'ADMIN' ? query.organizer : user.id;
  return listPage({ ...query, organizer }, query);
}

// Un borrador solo lo ve su organizador o un admin; para los demás "no existe" (404)
async function getEvent(id, user) {
  const event = await eventRepository.findByIdPopulated(id);
  if (!event || (event.status === 'DRAFT' && !canManage(user, event))) throw AppError.notFound('Evento no encontrado');
  return toDTO(event);
}

async function createEvent(user, data) {
  await assertActiveCategory(data.category);
  if (data.startDate <= new Date()) throw AppError.badRequest('La fecha de inicio debe ser futura');
  const event = await eventRepository.create({
    ...data,
    organizer: user.id,
    availableSpots: data.capacity, // al crear, todos los espacios están libres
    status: 'DRAFT',
  });
  return toDTO(await eventRepository.findByIdPopulated(event.id));
}

async function updateEvent(user, id, data) {
  const event = await loadManageable(user, id);
  if (event.status === 'CANCELLED') throw AppError.conflict('No se puede modificar un evento cancelado');
  if (event.isFinished) throw AppError.conflict('No se puede modificar un evento que ya finalizó');
  if (data.category) await assertActiveCategory(data.category);

  const start = data.startDate ?? event.startDate;
  const end = data.endDate ?? event.endDate;
  if (data.startDate && data.startDate <= new Date()) throw AppError.badRequest('La fecha de inicio debe ser futura');
  if (end <= start) throw AppError.badRequest('La fecha de fin debe ser posterior a la de inicio');

  const { capacity, location, ...rest } = data;
  let updated = event;

  // La capacidad no puede quedar por debajo de lo ya reservado
  if (capacity !== undefined && capacity !== event.capacity) {
    const reserved = event.capacity - event.availableSpots;
    if (capacity < reserved) throw AppError.conflict(`Ya hay ${reserved} espacio(s) reservado(s): la capacidad no puede ser menor`);
    updated = await eventRepository.changeCapacity(id, event.capacity, capacity);
    if (!updated) throw AppError.conflict('El evento cambió mientras se editaba. Intente de nuevo.');
  }

  // location se actualiza campo por campo para poder cambiar solo la ciudad, por ejemplo
  const set = { ...rest };
  for (const [k, v] of Object.entries(location || {})) set[`location.${k}`] = v;
  // Si cambia la fecha de inicio, el recordatorio se debe enviar otra vez con la fecha nueva
  if (data.startDate && data.startDate.getTime() !== event.startDate.getTime()) set.reminderSentAt = null;
  if (Object.keys(set).length) updated = await eventRepository.updateById(id, { $set: set });
  else updated = await eventRepository.findByIdPopulated(id);
  return toDTO(updated);
}

async function publishEvent(user, id) {
  const event = await loadManageable(user, id);
  if (event.status !== 'DRAFT') throw AppError.conflict('Solo se puede publicar un evento en borrador');
  if (!event.imageKey) throw AppError.badRequest('Agregue una imagen antes de publicar el evento');
  if (event.startDate <= new Date()) throw AppError.conflict('No se puede publicar un evento cuya fecha ya pasó');
  const updated = await eventRepository.transition(id, ['DRAFT'], { $set: { status: 'PUBLISHED', publishedAt: new Date() } });
  if (!updated) throw AppError.conflict('El evento cambió de estado. Intente de nuevo.');
  return toDTO(updated);
}

async function cancelEvent(user, id, reason) {
  const event = await loadManageable(user, id);
  if (event.status === 'CANCELLED') throw AppError.conflict('El evento ya está cancelado');
  if (event.isFinished) throw AppError.conflict('No se puede cancelar un evento que ya finalizó');
  const cancelledBy = user.role === 'ADMIN' ? 'ADMIN' : 'ORGANIZER';

  // TRANSACCIÓN: el evento, TODAS sus reservaciones y sus entradas se cancelan juntos (o nada)
  const { updated, attendees } = await withTransaction(async (session) => {
    const ev = await eventRepository.transition(id, ['DRAFT', 'PUBLISHED'], {
      $set: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: reason },
    }, session);
    if (!ev) throw AppError.conflict('El evento cambió de estado. Intente de nuevo.');
    const affected = await reservationRepository.findConfirmedByEvent(id, session);
    await reservationRepository.cancelAllForEvent(id, { cancelledBy, cancelReason: reason }, session);
    await ticketRepository.cancelAllForEvent(id, session);
    return { updated: ev, attendees: affected.map((r) => r.user) };
  });

  // Después de confirmar: avisar a cada asistente (si un correo falla, los demás igual se envían)
  await Promise.all(attendees.map((u) => notify(() => mailService.sendEventCancelled(u, updated, reason))));
  return { ...(await toDTO(updated)), cancelledReservations: attendees.length };
}

async function setImage(user, id, file) {
  if (!file) throw AppError.badRequest('Adjunte la imagen en el campo "image"');
  const event = await loadManageable(user, id);
  if (event.status === 'CANCELLED') throw AppError.conflict('No se puede modificar un evento cancelado');
  const key = await storageService.uploadEventImage(event.id, file.buffer);
  const updated = await eventRepository.updateById(id, { $set: { imageKey: key } });
  await storageService.deleteFile(event.imageKey); // la imagen anterior ya no se usa
  return toDTO(updated);
}

module.exports = { listPublic, listManage, getEvent, createEvent, updateEvent, publishEvent, cancelEvent, setImage };