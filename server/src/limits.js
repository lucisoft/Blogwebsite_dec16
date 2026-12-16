import rateLimit from 'express-rate-limit';

const make = (windowMin, max, error = 'too_many_requests') =>
  rateLimit({
    windowMs: windowMin * 60_000,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error },
  });

export const globalLimit = make(15, 600);
export const adminLimit = make(15, 900);
export const loginStartLimit = make(15, 20, 'too_many_logins'); // brute force protection on session start
export const formLimit = make(60, 10);      // contact + newsletter
export const rateLimitVote = make(60, 40);  // ratings
export const viewLimit = make(60, 200);     // view counter
