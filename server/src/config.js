import 'dotenv/config';

const need = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing environment variable ${k}. See server/.env.example`);
  return v;
};

const idle = Number(process.env.ADMIN_IDLE_MINUTES || 60);
const siteUrl = (process.env.SITE_URL || 'http://localhost:5173').replace(/\/$/, '');

export const cfg = {
  port: Number(process.env.PORT || 4000),
  supabaseUrl: need('SUPABASE_URL'),
  serviceKey: need('SUPABASE_SERVICE_ROLE_KEY'),
  hashSalt: need('HASH_SALT'),
  siteUrl, // public address, e.g. https://www.example.com (sitemap, canonical links, share tags)
  clientOrigin: (process.env.CLIENT_ORIGIN || siteUrl).replace(/\/$/, ''), // same as SITE_URL when one server serves both
  // never below 5 minutes, never above 12 hours
  idleMinutes: Math.min(720, Math.max(5, Number.isFinite(idle) ? idle : 60)),
  trustProxy: process.env.TRUST_PROXY === '1',
  clientDist: process.env.CLIENT_DIST || '',
  isProd: process.env.NODE_ENV === 'production',
  // Google Analytics 4 measurement id (G-XXXXXXXXXX). Empty = no analytics.
  gaId: /^G-[A-Z0-9]{4,20}$/.test((process.env.GA_MEASUREMENT_ID || '').trim()) ? process.env.GA_MEASUREMENT_ID.trim() : '',
};

// Catch the most common go-live mistakes early (shown in the server log / pm2 logs).
if (process.env.GA_MEASUREMENT_ID && !cfg.gaId) console.warn('WARNING: GA_MEASUREMENT_ID should look like G-XXXXXXXXXX. Analytics is off.');
if (cfg.isProd) {
  if (/localhost|127\.0\.0\.1/.test(cfg.siteUrl)) console.warn('WARNING: SITE_URL still points to localhost. Set it to your https:// domain in server/.env');
  else if (!cfg.siteUrl.startsWith('https://')) console.warn('WARNING: SITE_URL should start with https://');
  if (!cfg.clientDist) console.warn('WARNING: CLIENT_DIST is empty, so the website pages are not served. Set CLIENT_DIST=../client/dist');
  if (cfg.hashSalt.length < 24 || /change-me/.test(cfg.hashSalt)) console.warn('WARNING: HASH_SALT is weak. Use a long random value.');
}
