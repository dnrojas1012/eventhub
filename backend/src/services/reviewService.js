// Comentarios y calificaciones (RF-07).
// Regla del sistema (pregunta P10 al profesor): solo califica y comenta quien ASISTIÓ,
// es decir, quien tiene una entrada de ese evento validada en el acceso (estado USED).
const AppError = require('../utils/AppError');
const reviewRepository = require('../repositories/reviewRepository');
const eventRepository = require('../repositories/eventRepository');
const ticketRepository = require('../repositories/ticketRepository');
const { getPagination, paginated } = require('../utils/pagination');

// Toda la regla de "quién puede calificar" está aquí: si el profesor pide otra, solo cambia esta función
async function assertCanReview(user, event) {
  const attended = await ticketRepository.hasAttended(event.id, user.id);
  if (!attended) {
    throw new AppError(403, 'NOT_ATTENDED', 'Solo puede calificar y comentar quien asistió al evento (entrada validada en el acceso)');
  }
}

async function loadVisibleEvent(eventId) {
  const event = await eventRepository.findById(eventId);
  if (!event || event.status === 'DRAFT') throw AppError.notFound('Evento no encontrado');
  return event;
}

async function create(user, eventId, { rating, comment }) {
  const event = await loadVisibleEvent(eventId);
  await assertCanReview(user, event);
  let review;
  try {
    review = await reviewRepository.create({ event: event.id, user: user.id, rating, comment });
  } catch (err) {
    if (err.code === 11000) throw new AppError(409, 'ALREADY_REVIEWED', 'Ya calificó este evento. Puede editar su reseña.');
    throw err;
  }
  const summary = await reviewRepository.recalculateEventRating(event.id);
  return { review: (await reviewRepository.findByIdPopulated(review.id)).toJSON(), summary };
}

// Solo el autor edita o borra la suya (el ADMIN también puede borrar)
async function loadOwn(user, reviewId, { allowAdmin = false } = {}) {
  const review = await reviewRepository.findById(reviewId);
  const isOwner = review && review.user.toString() === user.id;
  if (!review || (!isOwner && !(allowAdmin && user.role === 'ADMIN'))) throw AppError.notFound('Reseña no encontrada');
  return review;
}

async function update(user, reviewId, data) {
  const review = await loadOwn(user, reviewId);
  if (review.status === 'HIDDEN') throw AppError.conflict('La reseña fue ocultada por un administrador y no se puede editar');
  const updated = await reviewRepository.updateById(reviewId, { $set: data });
  const summary = await reviewRepository.recalculateEventRating(review.event);
  return { review: updated.toJSON(), summary };
}

async function remove(user, reviewId) {
  const review = await loadOwn(user, reviewId, { allowAdmin: true });
  await reviewRepository.deleteById(reviewId);
  await reviewRepository.recalculateEventRating(review.event);
}

// Moderación (ADMIN): ocultar o volver a mostrar. Las ocultas no cuentan en el promedio.
async function moderate(admin, reviewId, { hidden, reason }) {
  const review = await reviewRepository.findById(reviewId);
  if (!review) throw AppError.notFound('Reseña no encontrada');
  const updated = await reviewRepository.updateById(reviewId, {
    $set: { status: hidden ? 'HIDDEN' : 'VISIBLE', moderatedBy: admin.id, moderatedAt: new Date(), moderationReason: reason },
  });
  const summary = await reviewRepository.recalculateEventRating(review.event);
  return { review: updated.toJSON(), summary };
}

// Público: reseñas visibles + promedio. El ADMIN puede pedir también las ocultas.
async function listForEvent(user, eventId, query) {
  const event = await loadVisibleEvent(eventId);
  const includeHidden = query.includeHidden && user?.role === 'ADMIN';
  const pg = getPagination(query);
  const { items, total } = await reviewRepository.listByEvent(event.id, { includeHidden, ...pg });
  return {
    ...paginated(items.map((r) => r.toJSON()), total, pg),
    summary: { average: event.ratingAvg, count: event.ratingCount },
  };
}

module.exports = { create, update, remove, moderate, listForEvent };