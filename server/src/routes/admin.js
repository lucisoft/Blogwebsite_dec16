import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import { sb } from '../supabase.js';
import { cfg } from '../config.js';
import { requireAdmin, allow } from '../auth.js';
import { clearPublicCache } from '../cache.js';
import { cleanHtml, readMinutes } from '../sanitize.js';
import { loginStartLimit, adminLimit } from '../limits.js';
import { postInput, categoryInput, adSlotInput, settingsInput, userInput, userUpdate, parse, makeSlug } from '../validate.js';

const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const uuid = (s) => /^[0-9a-f-]{36}$/i.test(s);

// Opens a session right after a fresh login (rate limited against password guessing).
r.post('/session/start', loginStartLimit, requireAdmin({ start: true }), (req, res) =>
  res.json({ user: req.user, idleMinutes: cfg.idleMinutes }));

r.use(adminLimit, requireAdmin());
// Any successful change (post, category, ads, settings) clears the public cache so visitors see it at once.
r.use((req, res, next) => {
  if (req.method !== 'GET') res.on('finish', () => { if (res.statusCode < 400) clearPublicCache(); });
  next();
});

r.get('/me', (req, res) => res.json({ user: req.user, idleMinutes: cfg.idleMinutes }));
r.post('/session/end', wrap(async (req, res) => {
  await sb.from('admin_activity').delete().eq('user_id', req.user.id);
  res.status(204).end();
}));

r.get('/stats', wrap(async (req, res) => {
  const count = async (f) => { const q = sb.from('posts').select('id', { count: 'exact', head: true }); return (f ? f(q) : q).then((x) => x.count ?? 0); };
  const [total, published, drafts, cats, msgs, subs] = await Promise.all([
    count(), count((q) => q.eq('status', 'published')), count((q) => q.eq('status', 'draft')),
    sb.from('categories').select('id', { count: 'exact', head: true }).then((x) => x.count ?? 0),
    sb.from('contact_messages').select('id', { count: 'exact', head: true }).then((x) => x.count ?? 0),
    sb.from('subscribers').select('email', { count: 'exact', head: true }).then((x) => x.count ?? 0),
  ]);
  res.json({ total, published, drafts, categories: cats, messages: msgs, subscribers: subs });
}));

// ---- posts ----
r.get('/posts', wrap(async (req, res) => {
  let q = sb.from('posts').select('id,slug,title,status,views,rating_avg,rating_count,published_at,updated_at,author_id,categories(slug,name_ta,color)').order('updated_at', { ascending: false }).limit(200);
  if (req.user.role === 'writer') q = q.eq('author_id', req.user.id); // writers see only their own
  const { data, error } = await q;
  if (error) throw error;
  res.json(data);
}));

r.get('/posts/:id', wrap(async (req, res) => {
  if (!uuid(req.params.id)) return res.status(404).json({ error: 'not_found' });
  const { data, error } = await sb.from('posts').select('*').eq('id', req.params.id).maybeSingle();
  if (error) throw error;
  if (!data || (req.user.role === 'writer' && data.author_id !== req.user.id)) return res.status(404).json({ error: 'not_found' });
  res.json(data);
}));

// isNew: only a new post gets a generated slug. On update a missing slug keeps the old one,
// so published links do not break.
const prepare = (b, user, isNew = false) => {
  const row = { ...b, body: cleanHtml(b.body) };
  if (b.slug) row.slug = b.slug; else if (isNew) row.slug = makeSlug(); else delete row.slug;
  row.read_minutes = readMinutes(row.body);
  if (user.role === 'writer') { row.status = 'draft'; row.published_at = null; } // writers cannot publish
  if (row.status === 'published' && !row.published_at) row.published_at = new Date().toISOString();
  if (row.status === 'scheduled' && !row.published_at) row.status = 'draft';
  if (row.status === 'draft') row.published_at = row.published_at ?? null;
  return row;
};

r.post('/posts', wrap(async (req, res) => {
  const b = parse(postInput, req.body, res); if (!b) return;
  const { data, error } = await sb.from('posts').insert({ ...prepare(b, req.user, true), author_id: req.user.id }).select('id,slug').single();
  if (error) return res.status(400).json({ error: 'save_failed', details: [error.message] });
  res.status(201).json(data);
}));

r.put('/posts/:id', wrap(async (req, res) => {
  if (!uuid(req.params.id)) return res.status(404).json({ error: 'not_found' });
  const b = parse(postInput, req.body, res); if (!b) return;
  const { data: cur } = await sb.from('posts').select('author_id,status').eq('id', req.params.id).maybeSingle();
  if (!cur || (req.user.role === 'writer' && (cur.author_id !== req.user.id || cur.status !== 'draft'))) return res.status(404).json({ error: 'not_found' });
  const { data, error } = await sb.from('posts').update(prepare(b, req.user)).eq('id', req.params.id).select('id,slug').single();
  if (error) return res.status(400).json({ error: 'save_failed', details: [error.message] });
  res.json(data);
}));

r.delete('/posts/:id', allow('admin', 'editor'), wrap(async (req, res) => {
  if (!uuid(req.params.id)) return res.status(404).json({ error: 'not_found' });
  const { error } = await sb.from('posts').delete().eq('id', req.params.id);
  if (error) throw error;
  res.status(204).end();
}));

// ---- categories ----
r.get('/categories', wrap(async (req, res) => {
  const { data, error } = await sb.from('categories').select('*').order('sort');
  if (error) throw error;
  res.json(data);
}));
r.post('/categories', allow('admin', 'editor'), wrap(async (req, res) => {
  const b = parse(categoryInput, req.body, res); if (!b) return;
  const { data, error } = await sb.from('categories').insert(b).select().single();
  if (error) return res.status(400).json({ error: 'save_failed', details: [error.message] });
  res.status(201).json(data);
}));
r.put('/categories/:id', allow('admin', 'editor'), wrap(async (req, res) => {
  if (!uuid(req.params.id)) return res.status(404).json({ error: 'not_found' });
  const b = parse(categoryInput, req.body, res); if (!b) return;
  const { data, error } = await sb.from('categories').update(b).eq('id', req.params.id).select().single();
  if (error) return res.status(400).json({ error: 'save_failed', details: [error.message] });
  res.json(data);
}));
r.delete('/categories/:id', allow('admin'), wrap(async (req, res) => {
  if (!uuid(req.params.id)) return res.status(404).json({ error: 'not_found' });
  const { error } = await sb.from('categories').delete().eq('id', req.params.id);
  if (error) return res.status(409).json({ error: 'category_in_use', details: ['Move or delete its posts first'] });
  res.status(204).end();
}));

// ---- ads + settings (admin only) ----
r.get('/ads', allow('admin'), wrap(async (req, res) => {
  const [s, a] = await Promise.all([sb.from('ad_slots').select('*').order('key'), sb.from('site_settings').select('key,value')]);
  if (s.error) throw s.error; if (a.error) throw a.error;
  res.json({ slots: s.data, settings: Object.fromEntries(a.data.map((x) => [x.key, x.value])) });
}));
r.put('/ads/:key', allow('admin'), wrap(async (req, res) => {
  const b = parse(adSlotInput, req.body, res); if (!b) return;
  if (!/^[a-z-]{3,30}$/.test(req.params.key)) return res.status(404).json({ error: 'not_found' });
  const { error } = await sb.from('ad_slots').update(b).eq('key', req.params.key);
  if (error) throw error;
  res.status(204).end();
}));
r.put('/settings', allow('admin'), wrap(async (req, res) => {
  const b = parse(settingsInput, req.body, res); if (!b) return;
  const rows = Object.entries(b).map(([key, value]) => ({ key, value }));
  if (rows.length) { const { error } = await sb.from('site_settings').upsert(rows); if (error) throw error; }
  res.status(204).end();
}));

// ---- users and roles (admin only) ----
const adminCount = async () => (await sb.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'admin')).count ?? 0;
r.get('/users', allow('admin'), wrap(async (req, res) => {
  const [p, u] = await Promise.all([sb.from('profiles').select('id,display_name,role'), sb.auth.admin.listUsers({ page: 1, perPage: 200 })]);
  if (p.error) throw p.error; if (u.error) throw u.error;
  const byId = new Map(u.data.users.map((x) => [x.id, x]));
  res.json(p.data.map((x) => ({ ...x, email: byId.get(x.id)?.email || '', last_sign_in_at: byId.get(x.id)?.last_sign_in_at || null })));
}));
r.post('/users', allow('admin'), wrap(async (req, res) => {
  const b = parse(userInput, req.body, res); if (!b) return;
  const { data, error } = await sb.auth.admin.createUser({ email: b.email, password: b.password, email_confirm: true });
  if (error || !data?.user) return res.status(400).json({ error: 'create_failed', details: [error?.message || 'could not create user'] });
  const ins = await sb.from('profiles').insert({ id: data.user.id, display_name: b.display_name, role: b.role });
  if (ins.error) { await sb.auth.admin.deleteUser(data.user.id); throw ins.error; }
  res.status(201).json({ id: data.user.id });
}));
r.patch('/users/:id', allow('admin'), wrap(async (req, res) => {
  if (!uuid(req.params.id)) return res.status(404).json({ error: 'not_found' });
  const b = parse(userUpdate, req.body, res); if (!b) return;
  if (b.role && b.role !== 'admin') {
    const { data: cur } = await sb.from('profiles').select('role').eq('id', req.params.id).maybeSingle();
    if (cur?.role === 'admin' && (req.params.id === req.user.id || (await adminCount()) <= 1))
      return res.status(409).json({ error: 'last_admin', details: ['You cannot remove your own admin role or the last admin'] });
  }
  const { error } = await sb.from('profiles').update(b).eq('id', req.params.id);
  if (error) throw error;
  res.status(204).end();
}));
r.delete('/users/:id', allow('admin'), wrap(async (req, res) => {
  if (!uuid(req.params.id)) return res.status(404).json({ error: 'not_found' });
  if (req.params.id === req.user.id) return res.status(409).json({ error: 'last_admin', details: ['You cannot delete yourself'] });
  const { error } = await sb.auth.admin.deleteUser(req.params.id); // cascades to profiles and admin_activity
  if (error) throw error;
  res.status(204).end();
}));

// ---- image upload ----
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });
const sniff = (b) => {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['jpg', 'image/jpeg'];
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ['png', 'image/png'];
  if (b.length > 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return ['webp', 'image/webp'];
  return null;
};
r.post('/upload', upload.single('file'), wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no_file' });
  const kind = sniff(req.file.buffer); // trust the bytes, not the file name or browser mime type
  if (!kind) return res.status(400).json({ error: 'only_jpg_png_webp' });
  const name = `${new Date().getFullYear()}/${crypto.randomBytes(12).toString('hex')}.${kind[0]}`; // random name, never the user's
  const { error } = await sb.storage.from('post-images').upload(name, req.file.buffer, { contentType: kind[1], upsert: false });
  if (error) throw error;
  res.status(201).json({ url: sb.storage.from('post-images').getPublicUrl(name).data.publicUrl });
}));

export default r;
