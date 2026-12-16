import 'dotenv/config';

const need = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing environment variable ${k}. See server/.env.example`);
  return v;
};

const idle = Number(process.env.ADMIN_IDLE_MINUTES || 60);

export const cfg = {
  port: Number(process.env.PORT || 4000),
  supabaseUrl: need('SUPABASE_URL'),
  serviceKey: need('SUPABASE_SERVICE_ROLE_KEY'),
  hashSalt: need('HASH_SALT'),
  siteUrl: (process.env.SITE_URL || 'http://localhost:5173').replace(/\/$/, ''),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // never below 5 minutes, never above 12 hours
  idleMinutes: Math.min(720, Math.max(5, Number.isFinite(idle) ? idle : 60)),
  trustProxy: process.env.TRUST_PROXY === '1',
  clientDist: process.env.CLIENT_DIST || '',
  isProd: process.env.NODE_ENV === 'production',
};
