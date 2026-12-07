// Dashboards (RF-08 organizador, RF-09 administrador).
const dashboardRepository = require('../repositories/dashboardRepository');

// El ORGANIZER ve sus propios números; el ADMIN puede ver los de cualquier organizador con ?organizerId=
function organizer(user, query) {
  const organizerId = user.role === 'ADMIN' && query.organizerId ? query.organizerId : user.id;
  return dashboardRepository.organizerStats(organizerId);
}

const admin = () => dashboardRepository.adminStats();

module.exports = { organizer, admin };