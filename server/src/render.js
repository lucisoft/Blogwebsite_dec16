// Production only: sends the React page with the right <head> already filled in.
// Google, Bing, WhatsApp, Facebook, X and Telegram read these tags from the first HTML
// (link previews never run JavaScript). Each page gets: title, description, canonical URL,
// robots, Open Graph + Twitter tags, schema.org JSON-LD, and a <noscript> copy of the content.
// The data comes from the public API cache, so this adds almost no time.
import fs from 'node:fs';
import path from 'node:path';
import { cfg } from './config.js';
import { getJson } from './cache.js';

const esc = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n = 160) => { const t = String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const ldTag = (obj) => (obj ? `<script type="application/ld+json" id="ld-json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>` : '');
const SLUG = /^[a-z0-9-]{2,80}$/;

const STATIC = {
  '/about': ['எங்களைப் பற்றி', 'இந்தத் தளம், அதன் நோக்கம் மற்றும் ஆசிரியர் பற்றி.'],
  '/contact': ['தொடர்பு', 'கருத்துகள், திருத்தங்கள், கட்டுரை யோசனைகள் அல்லது விளம்பர விசாரணைகளுக்கு எங்களைத் தொடர்பு கொள்ளுங்கள்.'],
  '/privacy': ['தனியுரிமைக் கொள்கை', 'நாங்கள் சேகரிக்கும் தகவல்கள், குக்கீகள், Google AdSense விளம்பரங்கள் மற்றும் உங்கள் உரிமைகள்.'],
  '/terms': ['விதிமுறைகள்', 'இந்தத் தளத்தைப் பயன்படுத்துவதற்கான விதிமுறைகள் மற்றும் நிபந்தனைகள்.'],
  '/disclaimer': ['பொறுப்புத் துறப்பு', 'இந்தத் தளத்தின் தகவல்கள் பற்றிய பொறுப்புத் துறப்பு.'],
};

const list = (posts) => `<ul>${(posts || []).map((p) => `<li><a href="/a/${esc(p.slug)}">${esc(p.title)}</a></li>`).join('')}</ul>`;

/** Works out status, tags and noscript content for one path. */
export async function pageFor(urlPath) {
  const origin = cfg.siteUrl;
  const site = (await getJson('/api/site'))?.settings || {};
  const name = site.site_name || 'நுட்பம்';
  const base = { site: name, status: 200, title: `${name}: தமிழில் தொழில்நுட்பமும் அறிவியலும்`, ogTitle: name, desc: site.seo_description || '', url: origin + (urlPath === '/' ? '/' : urlPath),
    image: `${origin}/og-image.png`, type: 'website', robots: 'index, follow, max-image-preview:large', ld: null, body: '', extra: '' };
  const titled = (t) => ({ title: `${t} | ${name}`, ogTitle: t });
  const notFound = { ...base, ...titled('பக்கம் கிடைக்கவில்லை'), status: 404, robots: 'noindex, follow', desc: '' };

  if (urlPath === '/') {
    const home = await getJson('/api/home');
    return { ...base,
      ld: { '@context': 'https://schema.org', '@type': 'WebSite', name, url: `${origin}/`, inLanguage: 'ta',
        potentialAction: { '@type': 'SearchAction', target: `${origin}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
      body: `<h1>${esc(name)}</h1><p>${esc(base.desc)}</p>${list(home?.latest?.slice(0, 30))}` +
        `<ul>${(home?.categories || []).map((c) => `<li><a href="/c/${esc(c.slug)}">${esc(c.name_ta)}</a></li>`).join('')}</ul>` };
  }

  let m = urlPath.match(/^\/a\/([^/]+)\/?$/);
  if (m) {
    if (!SLUG.test(m[1])) return notFound;
    const d = await getJson(`/api/posts/${encodeURIComponent(m[1])}`);
    const p = d?.post;
    if (!p) return { ...notFound, ...titled('கட்டுரை கிடைக்கவில்லை') };
    const url = `${origin}/a/${p.slug}`;
    const image = p.cover_url || base.image;
    return { ...base, ...titled(p.title), url, image, type: 'article', desc: clip(p.summary || p.body),
      extra: [`<meta property="article:published_time" content="${esc(p.published_at)}">`,
        `<meta property="article:modified_time" content="${esc(p.updated_at || p.published_at)}">`,
        p.categories ? `<meta property="article:section" content="${esc(p.categories.name_ta)}">` : '',
        ...(p.tags || []).map((t) => `<meta property="article:tag" content="${esc(t)}">`)].join(''),
      ld: { '@context': 'https://schema.org', '@graph': [
        { '@type': 'NewsArticle', headline: p.title, description: p.summary || undefined, image: [image], datePublished: p.published_at,
          dateModified: p.updated_at || p.published_at, inLanguage: 'ta', mainEntityOfPage: url,
          author: { '@type': site.owner_name ? 'Person' : 'Organization', name: site.owner_name || `${name} குழு` },
          publisher: { '@type': 'Organization', name, logo: { '@type': 'ImageObject', url: `${origin}/favicon.svg` } },
          articleSection: p.categories?.name_ta, keywords: (p.tags || []).join(', ') || undefined },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'முகப்பு', item: `${origin}/` },
          ...(p.categories ? [{ '@type': 'ListItem', position: 2, name: p.categories.name_ta, item: `${origin}/c/${p.categories.slug}` }] : []),
          { '@type': 'ListItem', position: p.categories ? 3 : 2, name: p.title, item: url }] }] },
      // body was cleaned on save (sanitize-html), so it is safe to send as is
      body: `<article><h1>${esc(p.title)}</h1>${p.summary ? `<p><strong>${esc(p.summary)}</strong></p>` : ''}${p.body || ''}</article>` };
  }

  m = urlPath.match(/^\/c\/([^/]+)\/?$/);
  if (m) {
    const cats = (await getJson('/api/categories')) || [];
    const c = cats.find((x) => x.slug === m[1]);
    if (!c) return notFound;
    const posts = await getJson(`/api/posts?${new URLSearchParams({ page: 1, limit: 12, category: c.slug })}`);
    const empty = !posts?.items?.length;
    return { ...base, ...titled(c.name_ta), url: `${origin}/c/${c.slug}`, desc: c.description || `${c.name_ta}: சமீபத்திய தமிழ்க் கட்டுரைகள்`,
      robots: empty ? 'noindex, follow' : base.robots,
      ld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: c.name_ta, url: `${origin}/c/${c.slug}`, inLanguage: 'ta' },
      body: `<h1>${esc(c.name_ta)}</h1>${list(posts?.items)}` };
  }

  if (STATIC[urlPath]) { const [t, desc] = STATIC[urlPath]; return { ...base, ...titled(t), desc }; }
  if (urlPath === '/search') return { ...base, ...titled('தேடல்'), robots: 'noindex, follow', desc: '' };
  if (urlPath === '/admin' || urlPath.startsWith('/admin/')) return { ...base, ...titled('நிர்வாகம்'), robots: 'noindex, nofollow', desc: '', admin: true };
  return notFound;
}

export const gaTags = (id) => (id ? `<script src="/ga.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}"></script>` : '');

/** Puts the page's tags into index.html (the built one, or Vite's in development). */
export const fillTemplate = (html, pg, gaId = cfg.gaId) => {
  const head = [
    `<link rel="canonical" href="${esc(pg.url)}">`,
    `<meta name="robots" content="${pg.robots}">`,
    `<meta property="og:site_name" content="${esc(pg.site)}">`,
    `<meta property="og:type" content="${pg.type}">`,
    `<meta property="og:title" content="${esc(pg.ogTitle)}">`,
    pg.desc ? `<meta property="og:description" content="${esc(pg.desc)}">` : '',
    `<meta property="og:url" content="${esc(pg.url)}">`,
    `<meta property="og:image" content="${esc(pg.image)}">`,
    '<meta property="og:locale" content="ta_IN">',
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(pg.ogTitle)}">`,
    pg.desc ? `<meta name="twitter:description" content="${esc(pg.desc)}">` : '',
    `<meta name="twitter:image" content="${esc(pg.image)}">`,
    pg.extra, ldTag(pg.ld), gaTags(gaId),
  ].filter(Boolean).join('\n  ');
  return html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(pg.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, pg.desc ? `<meta name="description" content="${esc(pg.desc)}">` : '')
    .replace('</head>', `  ${head}\n</head>`)
    .replace('<div id="root"></div>', `<div id="root"></div>${pg.body ? `\n  <noscript><div class="wrap page">${pg.body}</div></noscript>` : ''}`);
};

/** Express handler for every page address (not /api, not files). */
export const renderPages = (dist) => {
  const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  return async (req, res, next) => {
    try {
      const pg = await pageFor(req.path);
      if (pg.admin) res.set('X-Robots-Tag', 'noindex, nofollow');
      res.status(pg.status).set('Cache-Control', 'no-cache').type('html').send(fillTemplate(template, pg));
    } catch (e) { next(e); }
  };
};
