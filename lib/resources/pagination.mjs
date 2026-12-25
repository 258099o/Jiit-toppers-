const DEFAULT_LIMIT = 200;
const MAX_LIMIT = 200;
const MAX_OFFSET = 100_000;

function positiveInteger(value, fallback) {
  if (typeof value !== 'string' || !/^\\d+$/.test(value)) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function parseResourcesPagination(searchParams) {
  const requestedLimit = positiveInteger(searchParams.get('limit'), DEFAULT_LIMIT);
  const limit = Math.min(requestedLimit, MAX_LIMIT);
  const requestedPage = positiveInteger(searchParams.get('page'), 1);
  const maxPage = Math.floor(MAX_OFFSET / limit) + 1;
  const page = Math.min(requestedPage, maxPage);

  return { page, limit, skip: (page - 1) * limit };
}
