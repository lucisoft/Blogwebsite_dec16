// Supabase (login) code is loaded only for admin calls, so normal visitors download much less.
const sbClient = () => import('./supabase.js').then((m) => m.supabase);

async function call(path, { method = 'GET', body, auth = false, form } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const { data } = await (await sbClient()).auth.getSession();
    if (!data.session) throw Object.assign(new Error('login_required'), { status: 401, code: 'login_required' });
    headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  const res = await fetch(`/api${path}`, { method, headers, body: form ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  if (res.status === 204) return null;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (auth && res.status === 401) await (await sbClient()).auth.signOut(); // idle timeout or bad token: leave
    throw Object.assign(new Error(json.error || 'request_failed'), { status: res.status, code: json.error, details: json.details });
  }
  return json;
}

// Small in-memory cache for public GET calls. A page that was seen (or prefetched on hover)
// opens instantly instead of flashing an empty "loading" screen. Entries live 60 seconds;
// the same request in flight is shared, not sent twice.
const TTL = 60_000;
const cache = new Map();
const cached = (path) => {
  const hit = cache.get(path);
  if (hit && (hit.data !== undefined ? Date.now() - hit.at < TTL : true)) return hit.promise;
  const promise = call(path).then((data) => { cache.set(path, { data, at: Date.now(), promise }); return data; })
    .catch((e) => { cache.delete(path); throw e; });
  cache.set(path, { promise, at: Date.now() });
  return promise;
};
/** Returns already loaded data for a path right away (or undefined). */
export const peek = (path) => { const h = cache.get(path); return h && h.data !== undefined && Date.now() - h.at < TTL ? h.data : undefined; };
export const paths = {
  home: '/home',
  post: (slug) => `/posts/${encodeURIComponent(slug)}`,
  posts: (p) => `/posts?${new URLSearchParams(p)}`,
};
/** Starts loading an article in the background (used on hover / touch of a link). */
export const prefetchPost = (slug) => { if (slug) cached(paths.post(slug)).catch(() => {}); };

export const api = {
  site: () => cached('/site'),
  categories: () => cached('/categories'),
  home: () => cached(paths.home),
  posts: (p) => cached(paths.posts(p)),
  post: (slug) => cached(paths.post(slug)),
  view: (slug) => call(`/posts/${encodeURIComponent(slug)}/view`, { method: 'POST' }).catch(() => {}),
  rate: (slug, stars) => call(`/posts/${encodeURIComponent(slug)}/rate`, { method: 'POST', body: { stars } }),
  contact: (b) => call('/contact', { method: 'POST', body: b }),
  newsletter: (b) => call('/newsletter', { method: 'POST', body: b }),
};

export const admin = {
  start: () => call('/admin/session/start', { method: 'POST', auth: true }),
  me: () => call('/admin/me', { auth: true }),
  end: () => call('/admin/session/end', { method: 'POST', auth: true }).catch(() => {}),
  stats: () => call('/admin/stats', { auth: true }),
  posts: () => call('/admin/posts', { auth: true }),
  post: (id) => call(`/admin/posts/${id}`, { auth: true }),
  savePost: (id, b) => call(id ? `/admin/posts/${id}` : '/admin/posts', { method: id ? 'PUT' : 'POST', body: b, auth: true }),
  delPost: (id) => call(`/admin/posts/${id}`, { method: 'DELETE', auth: true }),
  cats: () => call('/admin/categories', { auth: true }),
  saveCat: (id, b) => call(id ? `/admin/categories/${id}` : '/admin/categories', { method: id ? 'PUT' : 'POST', body: b, auth: true }),
  delCat: (id) => call(`/admin/categories/${id}`, { method: 'DELETE', auth: true }),
  ads: () => call('/admin/ads', { auth: true }),
  saveSlot: (key, b) => call(`/admin/ads/${key}`, { method: 'PUT', body: b, auth: true }),
  users: () => call('/admin/users', { auth: true }),
  addUser: (b) => call('/admin/users', { method: 'POST', body: b, auth: true }),
  saveUser: (id, b) => call(`/admin/users/${id}`, { method: 'PATCH', body: b, auth: true }),
  delUser: (id) => call(`/admin/users/${id}`, { method: 'DELETE', auth: true }),
  saveSettings: (b) => call('/admin/settings', { method: 'PUT', body: b, auth: true }),
  upload: (file) => { const f = new FormData(); f.append('file', file); return call('/admin/upload', { method: 'POST', form: f, auth: true }); },
};
