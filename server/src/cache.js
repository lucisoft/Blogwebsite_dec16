// Tiny in-memory cache for public read-only API answers.
// The database can be far away (each query is a network round trip of up to a second),
// so the home page, lists and articles are served from memory.
// - fresh for FRESH_MS: served from memory
// - after that, up to STALE_MS: still served at once, and refreshed in the background
// - on start, after any admin change, and every WARM_EVERY_MS, the home page, every category's
//   first page and the latest articles are loaded ahead, so even the first visitor never waits.
const FRESH_MS = 30_000;
const STALE_MS = 15 * 60_000;
const WARM_EVERY_MS = 5 * 60_000;
const WARM_ARTICLES = 60;
const MAX = 1000;
const store = new Map();
const refreshing = new Map();
let port = 4000;
let timer = null;

export const setCachePort = (p) => { port = p; };

/** Loads one URL into the cache (through the server itself). Returns its JSON or null. */
const refresh = (key) => {
  if (refreshing.has(key)) return refreshing.get(key);
  const p = fetch(`http://127.0.0.1:${port}${key}`, { headers: { 'x-cache-refresh': '1' } })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .finally(() => refreshing.delete(key));
  refreshing.set(key, p);
  return p;
};

// runs jobs a few at a time so the database is not flooded
const pool = async (keys, size = 4) => {
  const queue = [...keys];
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await refresh(queue.shift()); }));
};

/** Warms the cache: home, site data, category lists and the latest articles. */
export const warmPublicCache = async () => {
  const [home] = await Promise.all([refresh('/api/home'), refresh('/api/site'), refresh('/api/categories'), refresh('/api/posts?page=1&limit=9')]);
  if (!home) return;
  const cats = (home.categories || []).map((c) => `/api/posts?${new URLSearchParams({ page: 1, limit: 12, category: c.slug })}`);
  const posts = (home.latest || []).slice(0, WARM_ARTICLES).map((p) => `/api/posts/${encodeURIComponent(p.slug)}`);
  await pool([...cats, ...posts]);
};

/** Starts warming now and keeps the cache warm in the background. */
export const startCacheWarmer = () => {
  warmPublicCache();
  if (!timer) { timer = setInterval(warmPublicCache, WARM_EVERY_MS); timer.unref?.(); }
};

/** After an admin change: drop old answers and load the new ones right away. */
export const clearPublicCache = () => { store.clear(); warmPublicCache(); };

/** Reads a public API answer: from memory when we have it, else loads it (null if missing). */
export const getJson = async (key) => {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < STALE_MS) {
    if (Date.now() - hit.at >= FRESH_MS) refresh(key);
    return hit.body;
  }
  return refresh(key);
};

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
