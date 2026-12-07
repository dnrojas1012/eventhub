    function getPagination(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
}

function paginated(items, total, { page, limit }) {
  return { data: items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 } };
}

module.exports = { getPagination, paginated };