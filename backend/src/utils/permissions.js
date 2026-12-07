// Reglas de permisos compartidas por varios servicios
function canManageEvent(user, event) {
  if (!user || !event) return false;
  if (user.role === 'ADMIN') return true;
  const organizerId = event.organizer?._id ?? event.organizer;
  return organizerId.toString() === user.id;
}

module.exports = { canManageEvent };