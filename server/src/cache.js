// Tiny in-memory cache for public read-only API answers.
// The database can be far away (each query is a network round trip of up to a second),
// so the same home page, list or article is served from memory.
// - fresh for FRESH_MS: served from memory
// - after that, up to STALE_MS: still served at once, and refreshed in the background
// Any successful admin change clears it, so edits show up at once.
const FRESH_MS = 30_000;
const STALE_MS = 10 * 60_000;
const MAX = 500;
const store = new Map();
const refreshing = new Set();
let port = 4000;

export const clearPublicCache = () => { store.clear(); warmPublicCache(); };
export const setCachePort = (p) => { port = p; };

const refresh = (key) => {
  if (refreshing.has(key)) return;
  refreshing.add(key);
  fetch(`http://127.0.0.1:${port}${key}`, { headers: { 'x-cache-refresh': '1' } })
    .catch(() => {})
    .finally(() => refreshing.delete(key));
};

/** Warms the cache for the pages most visitors open first. */
export const warmPublicCache = () => ['/api/site', '/api/categories', '/api/home', '/api/posts?page=1&limit=9'].forEach(refresh);

/** Express middleware: caches 200 JSON answers of GET requests by URL. */
export const publicCache = (req, res, next) => {
  if (req.method !== 'GET') return next();
  const key = req.originalUrl;
  const hit = store.get(key);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (!req.headers['x-cache-refresh'] && age < STALE_MS) {
    if (age >= FRESH_MS) refresh(key);
    if (hit.cc) res.set('Cache-Control', hit.cc);
    return res.json(hit.body);
  }
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode === 200) {
      store.delete(key);
      if (store.size >= MAX) store.delete(store.keys().next().value);
      store.set(key, { body, at: Date.now(), cc: res.get('Cache-Control') });
    }
    return json(body);
  };
  next();
};
