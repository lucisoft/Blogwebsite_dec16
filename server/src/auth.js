import { cfg } from './config.js';
import { sb } from './supabase.js';

const ROLES = ['admin', 'editor', 'writer'];

const decode = (jwt) => {
  try { return JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8')); } catch { return {}; }
};

// Pure helper so it can be unit tested.
export const isIdle = (lastSeen, now = Date.now(), idleMinutes = cfg.idleMinutes) =>
  !!lastSeen && now - new Date(lastSeen).getTime() > idleMinutes * 60_000;

/**
 * Checks the Supabase access token (short-lived JWT, refreshed by the browser),
 * the user's role, and the idle timeout. `start: true` is used once right after
 * a fresh password login to open the session.
 */
export const requireAdmin = ({ start = false } = {}) => async (req, res, next) => {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'login_required' });

    const { data, error } = await sb.auth.getUser(token); // verifies signature + expiry with Supabase
    if (error || !data?.user) return res.status(401).json({ error: 'invalid_token' });
    const uid = data.user.id;

    const { data: prof } = await sb.from('profiles').select('role,display_name').eq('id', uid).maybeSingle();
    if (!prof || !ROLES.includes(prof.role)) return res.status(403).json({ error: 'not_an_admin' });

    if (start) {
      // only a login that happened in the last 2 minutes may open a session
      const signedInAt = decode(token).amr?.[0]?.timestamp; // seconds
      if (!signedInAt || Date.now() / 1000 - signedInAt > 120) return res.status(401).json({ error: 'login_again' });
    } else {
      const { data: act } = await sb.from('admin_activity').select('last_seen').eq('user_id', uid).maybeSingle();
      if (!act || isIdle(act.last_seen)) return res.status(401).json({ error: 'idle_timeout' });
    }
    await sb.from('admin_activity').upsert({ user_id: uid, last_seen: new Date().toISOString() });

    req.user = { id: uid, email: data.user.email, role: prof.role, name: prof.display_name };
    next();
  } catch (e) {
    next(e);
  }
};

export const allow = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : res.status(403).json({ error: 'forbidden' });
