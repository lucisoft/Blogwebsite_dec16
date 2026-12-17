# உங்கள் சொந்த server-இல் தளத்தை ஏற்றுதல் (Deploy guide)

இந்த வழிகாட்டி ஒரு **Linux (Ubuntu 22.04 / 24.04) VPS**-க்கு. (Hostinger, DigitalOcean, AWS Lightsail, Contabo போன்றவை.)
ஒரே Node.js server தளத்தையும் API-யையும் தருகிறது; முன்னால் Nginx (HTTPS), pm2 அதை எப்போதும் ஓட வைக்கிறது.

கீழே எல்லா இடத்திலும் `example.com` என்பதை **உங்கள் domain**-ஆக மாற்றுங்கள்.

---

## 0. முன்பே தேவை

1. ஒரு Ubuntu VPS (குறைந்தது 1 GB RAM) மற்றும் அதன் IP முகவரி.
2. உங்கள் domain-இன் DNS-இல் (domain வாங்கிய இடத்தில்) இரண்டு **A record**:
   - `example.com` → VPS IP
   - `www.example.com` → VPS IP
3. Supabase project (ஏற்கனவே உள்ளது). அதன் URL, publishable key, secret key.

> **வேகம்:** உங்கள் Supabase database ஸ்வீடனில் (eu-north-1) உள்ளது. VPS-ஐ **ஐரோப்பாவில்** (Stockholm / Frankfurt) எடுத்தால் server-க்கும் database-க்கும் இடையே தாமதம் மிகக் குறைவு. இந்திய வாசகர்களுக்கு Cloudflare (இலவசம்) முன்னால் வைத்தால் பக்கங்கள் வேகமாக வரும்.

---

## 1. Server-இல் தேவையான மென்பொருள்

SSH மூலம் VPS-இல் நுழைந்து (`ssh root@VPS-IP`):

```bash
# Node.js 22, Nginx, Certbot, Git
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs nginx certbot python3-certbot-nginx git
sudo npm install -g pm2

# firewall: SSH, HTTP, HTTPS மட்டும்
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw --force enable
```

## 2. Code-ஐ எடுத்தல்

```bash
sudo mkdir -p /var/www && cd /var/www
sudo git clone https://github.com/lucisoft/Blogwebsite_dec16.git nutpam
sudo chown -R $USER:$USER nutpam
cd nutpam
```

(repo private ஆக இருந்தால் GitHub-இல் ஒரு Deploy key அல்லது token தேவை.)

## 3. ரகசிய அமைப்புகள் (.env) — GitHub-க்கு ஒருபோதும் போகாது

```bash
# server
cp server/.env.production.example server/.env
openssl rand -hex 32          # இந்த எழுத்துக்களை HASH_SALT-க்கு copy செய்யுங்கள்
nano server/.env              # SUPABASE_URL, secret key, HASH_SALT, SITE_URL, CLIENT_ORIGIN நிரப்புங்கள்
chmod 600 server/.env

# client (build-க்கு மட்டும்; பொது key மட்டும்)
cp client/.env.production.example client/.env.production
nano client/.env.production   # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (publishable key)
```

`SITE_URL` மற்றும் `CLIENT_ORIGIN` இரண்டும் ஒன்றே: `https://www.example.com` (கடைசியில் `/` வேண்டாம்).

## 4. Build மற்றும் ஓட்டுதல் (pm2)

```bash
cd /var/www/nutpam
(cd client && npm ci && npm run build)
(cd server && npm ci --omit=dev && npm test)

pm2 start ecosystem.config.cjs
pm2 save
pm2 startup        # அது காட்டும் ஒரு கட்டளையை copy செய்து ஓட்டுங்கள் (reboot-க்குப் பிறகும் தானாகத் தொடங்கும்)

curl -I http://127.0.0.1:4000/        # "200 OK" வர வேண்டும்
pm2 logs nutpam --lines 30            # "WARNING" ஏதும் இருந்தால் .env-ஐச் சரிசெய்யுங்கள்
```

## 5. Nginx + இலவச HTTPS (Let's Encrypt)

```bash
sudo cp deploy/nginx-nutpam.conf /etc/nginx/sites-available/nutpam
sudo sed -i 's/example\.com/உங்கள்-domain.com/g' /etc/nginx/sites-available/nutpam   # உங்கள் domain
sudo ln -s /etc/nginx/sites-available/nutpam /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# HTTPS சான்றிதழ் (தானாகப் புதுப்பிக்கப்படும்)
sudo certbot --nginx -d example.com -d www.example.com --redirect -m உங்கள்@email.com --agree-tos
```

இப்போது `https://www.example.com` திறக்க வேண்டும்.

> **முக்கியம்:** எல்லாப் பக்கங்களும் Nginx-இலிருந்து Node-க்கு (port 4000) போக வேண்டும். `client/dist/index.html`-ஐ Nginx நேரடியாகக் காட்டினால் (`root` / `try_files`), எல்லாக் கட்டுரைகளுக்கும் ஒரே தலைப்பும் WhatsApp/Facebook preview-வும் வரும். சரிபார்க்க: `curl -s https://www.example.com/a/ஒரு-கட்டுரை-slug | grep -E '<title>|og:title'` — அந்தக் கட்டுரையின் தலைப்பு வர வேண்டும்.

## 6. Supabase அமைப்புகள்

Supabase dashboard-இல்:
1. **Authentication → URL Configuration → Site URL**: `https://www.example.com`. **Redirect URLs**-இல் `https://www.example.com/**` சேர்க்கவும்.
2. **Authentication → Sign In / Providers → Email**: "Allow new users to sign up" **OFF**.
3. Admin கணக்குகளுக்கு **2-step verification (MFA)** இயக்கவும்.
4. **Database → Backups**: daily backup உள்ளதா எனப் பாருங்கள் (இலவச plan-இல் இல்லை; `pg_dump` cron அல்லது Pro plan).

## 7. நேரலைக்கு முன் சரிபார்ப்பு (Go-live checklist)

- [ ] **மாதிரிக் கட்டுரைகளை நீக்குங்கள்**: உங்கள் சொந்தக் கட்டுரைகள் தயாரானதும், Supabase → SQL Editor-இல் `supabase/remove-sample-content.sql` ஓட்டுங்கள் (ஒருமுறை; திரும்பப் பெற முடியாது). `seed.sql`-ஐ live தளத்தில் மீண்டும் ஓட்ட வேண்டாம்.
- [ ] **Admin → அமைப்புகள்**: தளப் பெயர், உண்மையான தொடர்பு மின்னஞ்சல், உரிமையாளர் பெயர், ஆசிரியர் அறிமுகம், முகப்பு SEO விளக்கம். (இவை எங்களைப் பற்றி, தனியுரிமை, தொடர்பு பக்கங்களில் தானாக வரும்.)
- [ ] **சட்டப் பக்கங்கள்**: `client/src/legal.js` உரையைப் படித்து உங்களுக்கு ஏற்ப மாற்றுங்கள்; மாற்றும்போது `LEGAL_UPDATED` தேதியையும் மாற்றுங்கள்.
- [ ] பகிர்வுப் படம்: `client/public/og-image.png` (1200×630) விரும்பினால் உங்கள் logo-வுடன் மாற்றுங்கள்.
- [ ] `https://www.example.com/robots.txt` மற்றும் `/sitemap.xml` திறக்கின்றனவா பாருங்கள் (உங்கள் domain காட்ட வேண்டும், localhost அல்ல).
- [ ] **Google Search Console**: domain-ஐச் சேர்த்து (DNS TXT மூலம் சரிபார்த்து), Sitemaps-இல் `sitemap.xml` சமர்ப்பிக்கவும். Bing Webmaster Tools-இலும் அதே.
- [ ] ஒரு கட்டுரை link-ஐ WhatsApp-இல் அனுப்பிப் பாருங்கள்: தலைப்பு, படம் வர வேண்டும். (Facebook Sharing Debugger, Google Rich Results Test-இலும் சோதிக்கலாம்.)
- [ ] AdSense: 20-30 சொந்தக் கட்டுரைகள் வெளியிட்ட பின் விண்ணப்பிக்கவும்; Admin → விளம்பரங்கள்-இல் Publisher ID.
- [ ] **Google Analytics (விருப்பம்)**: Google Analytics-இல் GA4 property உருவாக்கி, Admin → Data streams → Web-இல் உள்ள Measurement ID (`G-XXXXXXXXXX`)-ஐ `server/.env`-இல் `GA_MEASUREMENT_ID=G-XXXXXXXXXX` என எழுதி `pm2 restart nutpam`. காலியாக விட்டால் Analytics இல்லை. பாதுகாப்பு அமைப்பு (CSP) Google-இன் hosts-ஐ ஏற்கனவே அனுமதிக்கிறது; குக்கீ மறுத்தவர்களுக்கு cookie இல்லாமல் மட்டும் கணக்கிடும். Analytics → Reports → Realtime-இல் உங்கள் வருகை தெரிய வேண்டும்.

## 8. புதுப்பித்தல் (GitHub-இல் மாற்றம் வந்தால்)

```bash
cd /var/www/nutpam
git pull
(cd client && npm ci && npm run build)
(cd server && npm ci --omit=dev)
pm2 reload nutpam
```

## 9. பிரச்சனை வந்தால்

| அறிகுறி | பாருங்கள் |
|---|---|
| 502 Bad Gateway | `pm2 status`, `pm2 logs nutpam` (பெரும்பாலும் .env பிழை) |
| பக்கம் வெள்ளையாக | `client/.env.production` நிரப்பி மீண்டும் `npm run build` செய்தீர்களா |
| Admin login வேலை செய்யவில்லை | Supabase Site URL, publishable key சரியா |
| sitemap-இல் localhost | `server/.env`-இல் `SITE_URL` மாற்றி `pm2 reload nutpam` |
| படம் பதிவேற்றம் தோல்வி | படம் 2 MB-க்குக் கீழ், JPG/PNG/WebP மட்டும் |

## Windows server ஆக இருந்தால்

Node.js 22 நிறுவி, மேலே உள்ள படி 3-4 அப்படியே (PowerShell-இல் `copy` பயன்படுத்துங்கள்). pm2-க்குப் பதில் `pm2` + `pm2-installer` அல்லது NSSM மூலம் Windows service ஆக ஓட்டலாம்; Nginx-க்குப் பதில் IIS (URL Rewrite + ARR) அல்லது Caddy (தானாக HTTPS) பயன்படுத்தலாம். Linux VPS எளிதும் மலிவும்.

---

### SEO-வில் ஏற்கனவே உள்ளவை (code)
- ஒவ்வொரு பக்கத்துக்கும் server முதல் HTML-இலேயே: `<title>`, description, canonical, robots, Open Graph, Twitter card, JSON-LD (WebSite, NewsArticle, BreadcrumbList, CollectionPage), JavaScript இல்லாத crawler-களுக்கு `<noscript>` உள்ளடக்கம்.
- இல்லாத கட்டுரை/பக்கம் → உண்மையான 404. தேடல், admin, காலிப் பிரிவு → noindex.
- `/sitemap.xml` (கட்டுரைகள், பிரிவுகள், lastmod), `/robots.txt`, `/ads.txt`, `<html lang="ta">`.
- வேகம்: server cache (எல்லாப் பக்கங்களும் முன்கூட்டியே), சொந்த எழுத்துரு, hash பெயர் கொண்ட கோப்புகள் 1 வருடம் cache, Nginx gzip.
