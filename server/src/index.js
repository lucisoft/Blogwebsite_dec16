import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { cfg } from './config.js';
import { globalLimit } from './limits.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';
import seoRoutes from './routes/seo.js';
import { setCachePort, startCacheWarmer } from './cache.js';
import { renderPages, pageFor, fillTemplate } from './render.js';

const app = express();
app.disable('x-powered-by');
if (cfg.trustProxy) app.set('trust proxy', 1);

// Security headers. The CSP allows Google AdSense, Google Analytics / Tag Manager and Supabase, nothing else.
const supa = new URL(cfg.supabaseUrl).origin;
const GA_SCRIPT = ['https://www.googletagmanager.com'];
const GA_CONNECT = ['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com'];
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://pagead2.googlesyndication.com', 'https://www.googletagservices.com', 'https://partner.googleadservices.com', 'https://ep2.adtrafficquality.google', 'https://fundingchoicesmessages.google.com', ...GA_SCRIPT],
      frameSrc: ['https://googleads.g.doubleclick.net', 'https://tpc.googlesyndication.com', 'https://www.google.com', 'https://fundingchoicesmessages.google.com'],
      imgSrc: ["'self'", 'data:', 'blob:', supa, 'https:'],
      connectSrc: ["'self'", supa, 'https://api.open-meteo.com', 'https://pagead2.googlesyndication.com', 'https://ep1.adtrafficquality.google', 'https://fundingchoicesmessages.google.com', ...GA_CONNECT],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false, // required so ad iframes load
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  hsts: cfg.isProd ? { maxAge: 31536000, includeSubDomains: true } : false,
}));

// Admin requests carry a Bearer token (not cookies), so cross-site request forgery cannot ride on a cookie.
// CORS is still locked to our own site.
app.use((req, res, next) => {
  if (req.headers.origin === cfg.clientOrigin) {
    res.set({ 'Access-Control-Allow-Origin': cfg.clientOrigin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', Vary: 'Origin' });
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

app.use(globalLimit);
app.use(express.json({ limit: '300kb' }));

app.use(seoRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', publicRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));

// Development only: the Vite dev server (client/vite.config.js) sends its index.html here so each page
// gets the same per-page title, description and share tags as on the live server. Local calls only.
if (!cfg.isProd) {
  app.post('/__dev/render', express.text({ type: '*/*', limit: '2mb' }), async (req, res, next) => {
    try {
      if (!/^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress || '')) return res.status(403).end();
      const p = String(req.query.path || '/').split('?')[0];
      const pg = await pageFor(p);
      res.set('X-Page-Status', String(pg.status)).type('html').send(fillTemplate(String(req.body || ''), pg));
    } catch (e) { next(e); }
  });
}

// Production: serve the built React site from the same server.
if (cfg.clientDist) {
  const dist = path.resolve(cfg.clientDist);
  if (fs.existsSync(dist)) {
    // file names under /assets contain a content hash, so browsers may keep them for a year
    app.use('/assets', express.static(path.join(dist, 'assets'), { maxAge: '365d', immutable: true, fallthrough: false }));
    app.use(express.static(dist, { maxAge: '1d', index: false }));
    // every page address gets index.html with its own title, description, share tags and schema
    app.get('*', renderPages(dist));
  } else {
    console.warn(`CLIENT_DIST folder not found: ${dist}. Run "npm run build" in client/ first.`);
  }
}

// Errors: log the real reason on the server, show nothing sensitive to the visitor.
app.use((err, req, res, next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'file_too_large' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'too_large' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'bad_json' });
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

app.listen(cfg.port, () => {
  console.log(`Nutpam API listening on :${cfg.port}`);
  setCachePort(cfg.port);
  startCacheWarmer(); // pages are loaded ahead, so even the first visitor gets them from memory
});
export default app;
