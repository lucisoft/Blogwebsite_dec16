# நுட்பம் (Nutpam): Tamil tech and science blog

React website + Node.js API + Supabase (database, login, image storage).
No politics category is allowed (the API rejects it).

```
nutpam-app/
  supabase/schema.sql   tables, row level security, counters, image bucket
  supabase/seed.sql     9 categories, ad slots, settings, 10 sample posts
  server/               Node.js + Express API (port 4000)
    src/index.js        security headers, CORS, rate limits, routes
    src/auth.js         token check, roles, idle timeout
    src/sanitize.js     cleans article HTML (XSS)
    src/validate.js     input rules for every form
    src/routes/         public.js  admin.js  seo.js (sitemap, robots, ads.txt)
    test/               9 unit tests (npm test)
  client/               React (Vite) website and admin (port 5173)
    src/pages/          Home, Category, Article, Static, Contact
    src/admin/          Login, Dashboard, Posts, Editor, Categories, Ads, Settings
    src/legal.js        About, Privacy, Terms, Disclaimer text
```

## Run it (about 15 minutes)

1. **Supabase.** Create a free project at supabase.com.
   - SQL Editor: run `supabase/schema.sql`, then `supabase/seed.sql`.
   - Authentication > Providers > Email: **turn OFF "Allow new users to sign up"**.
   - Authentication > Sessions: set the time-box and inactivity timeout if your plan allows (optional, the app enforces idle logout itself).
2. **First admin.** Authentication > Users > Add user (email + strong password, tick "Auto confirm").
   Then in the SQL Editor:
   ```sql
   insert into profiles (id, display_name, role)
   select id, 'Owner', 'admin' from auth.users where email = 'YOU@EXAMPLE.COM';
   ```
   Roles: `admin` (everything), `editor` (publish, delete posts, categories), `writer` (own drafts only).
3. **Server.** `cd server && cp .env.example .env`, fill the Supabase URL and the **service role** key (Settings > API), set `HASH_SALT`. Then `npm install && npm run dev`.
4. **Website.** `cd client && cp .env.example .env`, fill the Supabase URL and the **anon** key. Then `npm install && npm run dev`.
5. Open http://localhost:5173 (site) and http://localhost:5173/admin (login).

**Going live on your own server:** follow [DEPLOY.md](DEPLOY.md) (Linux VPS, pm2, Nginx, free HTTPS, go-live checklist). Env examples: `server/.env.production.example`, `client/.env.production.example`. Remove the sample articles with `supabase/remove-sample-content.sql`.

**Google Analytics (optional):** set `GA_MEASUREMENT_ID=G-XXXXXXXXXX` in `server/.env` and restart. Empty means no analytics. The CSP already allows Google's Analytics and Tag Manager hosts. Each page's title and share tags come from the Node server, so serve every page through Node (never `dist/index.html` straight from Nginx).
Any Node host works (Render, Railway, a VPS). Use HTTPS (the host or Cloudflare provides it).

## Admin login and automatic logout
- Login uses Supabase Auth. The browser holds a short-lived access token (about 1 hour) plus a refresh token in `sessionStorage` (closing the tab logs out).
- Every admin request sends the token; the server verifies it with Supabase, checks the role, and checks idle time.
- **Idle logout:** default 60 minutes (`ADMIN_IDLE_MINUTES` in `server/.env`, minimum 5). The browser warns for the last 60 seconds ("stay logged in?"), then signs out. The server enforces the same limit, so a token left on a stolen or forgotten computer stops working too.
- A fresh login is required to open a session (only a password login in the last 2 minutes can start one), and that route is rate limited.

## Security in this code
| Risk | Protection |
|---|---|
| Stolen or guessed login | Supabase Auth, roles, idle timeout, rate limit on session start, sign-ups disabled |
| Reading or changing data directly | Row level security on every table; only the server (service role) writes |
| XSS in articles | `sanitize-html` on save + DOMPurify on display; scripts, iframes, styles, event handlers removed |
| Bad input | Zod validation on every route; slugs, colours, ids, publisher id all pattern checked |
| CSRF | Admin uses a Bearer token in a header (no cookies), CORS limited to your site |
| Spam and abuse | Rate limits (global, admin, forms, ratings, views), honeypot field on forms, ratings one per visitor (hashed IP) |
| Bad uploads | 2 MB limit, file type checked by its real bytes (JPG/PNG/WebP), random file name, stored in Supabase Storage |
| Headers | Helmet: CSP (allows only Google ads + your Supabase), HSTS in production, no sniffing, frame protection |
| Secrets | Only in `.env` files (git-ignored). The browser only gets the anon key |
| Errors | Real error stays in server logs; visitors see a generic message |

Still to do when going live (not code): two-step verification for admin accounts in Supabase, daily database backups (Supabase paid plans, or a scheduled `pg_dump`), Cloudflare in front for bot/DDoS protection, `npm audit` on a schedule.

## AdSense
- Admin > விளம்பர இடங்கள்: enter your Publisher ID (`pub-1234567890123456`) and the Slot ID of each unit, switch units on or off.
- The AdSense script loads only after a publisher id is saved and the visitor has not refused.
- `/ads.txt`, `/robots.txt` and `/sitemap.xml` are generated by the server.
- Rules built in: "விளம்பரங்கள்" label, no ads on empty or legal pages, no ads in admin, one sticky ad (300×600, desktop only).
- **EU, UK and Switzerland visitors:** Google requires a Google-certified consent platform. The simple banner here is a placeholder. In AdSense go to Privacy & messaging, create the free consent message, and it replaces this banner (also remove `ConsentBanner` for those regions if you prefer).
- AdSense needs real content before approval: publish 20-30 original articles first.

## Home page extras
- Weather (Chennai, free Open-Meteo, no key) and moon phase (computed in the browser), weekly digest band (top read articles), games zone (Tamil science quiz), video section (shows posts tagged `video` or `வீடியோ`).
- YouTube row and app promo appear only when you fill the links in Admin > அமைப்புகள் (HTTPS only).
- Not built: rocket-launch widget (needs a paid or key-based data source), comments, a rich-text editor upgrade (TipTap is a good later step).

## Users and roles
Admin > பயனர்கள் (admin role only): add a user with a temporary password you share privately, change roles, delete users. You cannot remove your own admin role or the last admin. Writers see only their own drafts and cannot publish.
The very first admin is still created by hand (steps above), because nobody can log in before one exists.

## Deploy (short version; full steps in DEPLOY.md)
1. Build the site: `cd client && npm ci && npm run build`.
2. Host the Node server on Render, Railway or a VPS: `cd server && npm ci && npm start`.
3. Set these environment variables on the host (never commit them): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `HASH_SALT`, `SITE_URL` (your https domain), `CLIENT_ORIGIN` (same domain), `ADMIN_IDLE_MINUTES`, `TRUST_PROXY=1`, `CLIENT_DIST=../client/dist`, `PORT`. The client build needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` at build time.
4. The Node server then serves both the API and the built React site from one domain.
5. Put Cloudflare in front for HTTPS, caching and DDoS protection.
6. In Supabase Auth > URL configuration set the Site URL to your domain, and turn off public sign-ups.
7. Before going live: turn on 2FA for all admin accounts, enable Supabase backups, run `npm audit` in both folders, and replace the placeholder cookie banner with Google's certified consent message.

## Tested and not yet tested
Server: 11 unit tests pass (sanitising, idle logic, validation, political categories blocked, users, https links). The API was started and checked for validation, security headers, limits and sanitising. The React site builds and was rendered in a browser against a mock API, including the new home widgets and the quiz.
The database (tables, row level security, storage bucket, sample data) is applied in the Supabase project and checked: visitors can read only categories and published posts.
**Not yet tested against live Supabase:** first admin login (the "recent login" check reads the token's `amr` claim), saving a post, image upload, user management, and the weather request (blocked in the build sandbox). Please try these once after setting up `.env` and report any error.
