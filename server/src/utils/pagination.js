const MAX_LIMIT = 100;

function getPagination(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(query.limit, 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
}

function buildPaginated(items, total, { page, limit }) {
  return {
    items,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  };
}

/** Escape user input for safe use inside a RegExp. */
function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function searchRegex(value) {
  return new RegExp(escapeRegex(String(value).trim()), 'i');
}

function parseSort(sortParam, allowed, fallback = { createdAt: -1 }) {
  if (!sortParam) return fallback;
  const desc = sortParam.startsWith('-');
  const field = desc ? sortParam.slice(1) : sortParam;
  if (!allowed.includes(field)) return fallback;
  return { [field]: desc ? -1 : 1 };
}

module.exports = { getPagination, buildPaginated, escapeRegex, searchRegex, parseSort, MAX_LIMIT };
