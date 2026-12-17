import rateLimit from 'express-rate-limit';

const LOOPBACK = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

const make = (windowMin, max, error = 'too_many_requests') =>
  rateLimit({
    windowMs: windowMin * 60_000,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error },
    // the server's own cache warm-up calls (from this machine) are not visitors
    // (both the socket and req.ip must be local, so a visitor behind a local proxy cannot use it)
    skip: (req) => !!req.headers['x-cache-refresh'] && !req.headers['x-forwarded-for']
      && LOOPBACK.includes(req.socket.remoteAddress) && LOOPBACK.includes(req.ip),
  });

export const globalLimit = make(15, 600);
export const adminLimit = make(15, 900);
export const loginStartLimit = make(15, 20, 'too_many_logins'); // brute force protection on session start
export const formLimit = make(60, 10);      // contact + newsletter
export const rateLimitVote = make(60, 40);  // ratings
export const viewLimit = make(60, 200);     // view counter
