import { Router } from 'express';
import crypto from 'node:crypto';
import { sb } from '../supabase.js';
import { cfg } from '../config.js';
import { listQuery, ratingInput, contactInput, newsletterInput, parse } from '../validate.js';
import { formLimit, rateLimitVote, viewLimit } from '../limits.js';
import { publicCache, clearPublicCache } from '../cache.js';

const r = Router();
r.use(publicCache);
const COLS = 'id,slug,title,summary,cover_url,cover_alt,kind,views,rating_avg,rating_count,read_minutes,published_at,updated_at,tags,categories(slug,name_ta,color)';
const live = (q) => q.eq('status', 'published').lte('published_at', new Date().toISOString());
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const voterHash = (req) =>
  crypto.createHash('sha256').update(`${req.ip}|${req.headers['user-agent'] || ''}|${cfg.hashSalt}`).digest('hex');

r.get('/health', (req, res) => res.json({ ok: true }));

r.get('/categories', wrap(async (req, res) => {
  const { data, error } = await sb.from('categories').select('slug,name_ta,color,sort,show_in_menu,description').order('sort');
  if (error) throw error;
  res.set('Cache-Control', 'public, max-age=300').json(data);
}));

// everything the home page needs in one call
r.get('/home', wrap(async (req, res) => {
  const [latest, most, cats] = await Promise.all([
    live(sb.from('posts').select(COLS)).order('published_at', { ascending: false }).limit(60),
    live(sb.from('posts').select(COLS)).order('views', { ascending: false }).limit(5),
    sb.from('categories').select('slug,name_ta,color,sort,show_in_menu').order('sort'),
  ]);
  for (const x of [latest, most, cats]) if (x.error) throw x.error;
  res.set('Cache-Control', 'public, max-age=60').json({ latest: latest.data, mostRead: most.data, categories: cats.data });
}));

r.get('/posts', wrap(async (req, res) => {
  const q = parse(listQuery, req.query, res); if (!q) return;
  // One round trip: filter on the joined category slug instead of looking up its id first.
  let query = live(sb.from('posts').select(q.category ? COLS.replace('categories(', 'categories!inner(') : COLS, { count: 'exact' }));
  if (q.category) query = query.eq('categories.slug', q.category);
  if (q.q) query = query.ilike('title', `%${q.q.replace(/[%_\\,()]/g, ' ')}%`);
  const from = (q.page - 1) * q.limit;
  const { data, count, error } = await query.order('published_at', { ascending: false }).range(from, from + q.limit - 1);
  if (error) throw error;
  res.json({ items: data, total: count ?? 0, page: q.page, limit: q.limit });
}));

// one article + recommendations (related, top rated, most read)
r.get('/posts/:slug', wrap(async (req, res) => {
  if (!/^[a-z0-9-]{3,80}$/.test(req.params.slug)) return res.status(404).json({ error: 'not_found' });
  const { data: post, error } = await live(sb.from('posts').select(`${COLS},body,category_id`)).eq('slug', req.params.slug).maybeSingle();
  if (error) throw error;
  if (!post) return res.status(404).json({ error: 'not_found' });
  const [related, top, most] = await Promise.all([
    live(sb.from('posts').select(COLS)).eq('category_id', post.category_id).neq('id', post.id).order('published_at', { ascending: false }).limit(4),
    live(sb.from('posts').select(COLS)).gt('rating_count', 0).neq('id', post.id).order('rating_avg', { ascending: false }).order('rating_count', { ascending: false }).limit(4),
    live(sb.from('posts').select(COLS)).neq('id', post.id).order('views', { ascending: false }).limit(4),
  ]);
  res.json({ post, related: related.data || [], topRated: top.data || [], mostRead: most.data || [] });
}));

r.post('/posts/:slug/view', viewLimit, wrap(async (req, res) => {
  if (/^[a-z0-9-]{3,80}$/.test(req.params.slug)) await sb.rpc('increment_views', { p_slug: req.params.slug });
  res.status(204).end();
}));

r.post('/posts/:slug/rate', rateLimitVote, wrap(async (req, res) => {
  const body = parse(ratingInput, req.body, res); if (!body) return;
  if (!/^[a-z0-9-]{3,80}$/.test(req.params.slug)) return res.status(404).json({ error: 'not_found' });
  const { error } = await sb.rpc('rate_post', { p_slug: req.params.slug, p_hash: voterHash(req), p_stars: body.stars });
  if (error) throw error;
  clearPublicCache(); // new average shows on the next load
  res.status(204).end();
}));

// public site settings + ad slots (only what the browser needs)
r.get('/site', wrap(async (req, res) => {
  const [s, a] = await Promise.all([
    sb.from('site_settings').select('key,value').in('key', ['site_name', 'contact_email', 'publisher_id', 'seo_description', 'youtube_url', 'app_url', 'owner_name', 'owner_bio']),
    sb.from('ad_slots').select('key,slot_id,enabled'),
  ]);
  if (s.error) throw s.error; if (a.error) throw a.error;
  res.set('Cache-Control', 'public, max-age=120').json({
    settings: Object.fromEntries(s.data.map((x) => [x.key, x.value])),
    slots: Object.fromEntries(a.data.map((x) => [x.key, { slot_id: x.slot_id, enabled: x.enabled }])),
  });
}));

r.post('/contact', formLimit, wrap(async (req, res) => {
  const b = parse(contactInput, req.body, res); if (!b) return;
  if (b.website) return res.status(204).end();
  const { website, ...row } = b;
  const { error } = await sb.from('contact_messages').insert(row);
  if (error) throw error;
  res.status(201).json({ ok: true });
}));

r.post('/newsletter', formLimit, wrap(async (req, res) => {
  const b = parse(newsletterInput, req.body, res); if (!b) return;
  if (b.website) return res.status(204).end();
  const { error } = await sb.from('subscribers').upsert({ email: b.email.toLowerCase() });
  if (error) throw error;
  res.status(201).json({ ok: true });
}));

export default r;
