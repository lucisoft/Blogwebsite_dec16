import { Router } from 'express';
import { sb } from '../supabase.js';
import { cfg } from '../config.js';

const r = Router();
const esc = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

r.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(
    ['User-agent: *', 'Disallow: /admin', 'Disallow: /api/', 'Allow: /', '', 'User-agent: Mediapartners-Google', 'Allow: /', '', `Sitemap: ${cfg.siteUrl}/sitemap.xml`].join('\n'),
  );
});

// Google Analytics 4 start-up code. It is a file (not inline) so the strict CSP needs no 'unsafe-inline'.
// Only sent when GA_MEASUREMENT_ID is set. A visitor who refused cookies (localStorage ck = 'n')
// is counted without cookies (Consent Mode "denied"). Page views are sent by the app on each page
// change (client/src/seo.js), so the first view is not counted twice.
export const gaScript = (id) => `(function(){var id=${JSON.stringify(id)};window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments);}window.gtag=gtag;
var no=false;try{no=localStorage.getItem('ck')==='n';}catch(e){}
var v=no?'denied':'granted';
gtag('consent','default',{analytics_storage:v,ad_storage:v,ad_user_data:v,ad_personalization:v});
gtag('js',new Date());gtag('config',id,{send_page_view:false});})();
`;
r.get('/ga.js', (req, res) => {
  if (!cfg.gaId) return res.status(404).type('text/javascript').send('');
  res.type('text/javascript').set('Cache-Control', 'public, max-age=300').send(gaScript(cfg.gaId));
});

// Google AdSense requires this file at the site root.
r.get('/ads.txt', async (req, res, next) => {
  try {
    const { data } = await sb.from('site_settings').select('value').eq('key', 'publisher_id').maybeSingle();
    const id = data?.value;
    res.type('text/plain').send(id ? `google.com, ${id}, DIRECT, f08c47fec0942fa0\n` : '# Add your AdSense publisher id in Admin > Ads\n');
  } catch (e) { next(e); }
});

r.get('/sitemap.xml', async (req, res, next) => {
  try {
    const [p, c] = await Promise.all([
      sb.from('posts').select('slug,updated_at,categories(slug)').eq('status', 'published').lte('published_at', new Date().toISOString()).order('published_at', { ascending: false }).limit(5000),
      sb.from('categories').select('slug'),
    ]);
    const urls = [
      ...['/', '/about', '/contact', '/privacy', '/terms', '/disclaimer'].map((u) => ({ loc: u })),
      // only categories that have published articles (empty ones are noindex)
      ...(c.data || []).filter((x) => (p.data || []).some((q) => q.categories?.slug === x.slug)).map((x) => ({ loc: `/c/${x.slug}` })),
      ...(p.data || []).map((x) => ({ loc: `/a/${x.slug}`, lastmod: x.updated_at })),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `<url><loc>${esc(cfg.siteUrl + u.loc)}</loc>${u.lastmod ? `<lastmod>${new Date(u.lastmod).toISOString()}</lastmod>` : ''}</url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').set('Cache-Control', 'public, max-age=600').send(xml);
  } catch (e) { next(e); }
});

export default r;
