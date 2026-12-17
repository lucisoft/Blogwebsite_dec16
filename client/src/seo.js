import { useEffect } from 'react';
import { useSite } from './site.jsx';

// Keeps <head> tags right while the visitor moves between pages inside the app.
// The server already sends the same tags in the first HTML (for Google and for
// WhatsApp/Facebook/X previews, which do not run JavaScript), see server/src/render.js.

// The official address (SITE_URL) comes from the canonical link the server put in the first HTML,
// so links stay on one domain even if the visitor typed another form of it. Dev: current address.
const first = document.querySelector('link[rel=canonical]')?.getAttribute('href');
export const ORIGIN = (() => { try { return first ? new URL(first).origin : window.location.origin; } catch { return window.location.origin; } })();

const setMeta = (attr, key, value) => {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!value) { el?.remove(); return; }
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', value);
};
const setLink = (rel, href) => {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!href) { el?.remove(); return; }
  if (!el) { el = document.createElement('link'); el.setAttribute('rel', rel); document.head.appendChild(el); }
  el.setAttribute('href', href);
};

let lastView = '';

export const clip = (s, n = 160) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

/**
 * title: page title without the site name (empty = home)
 * description, image (absolute URL), type ('website' | 'article'), noindex, jsonLd (object)
 * ready: false while data is loading, so half-filled tags are never written
 */
export function useSeo({ title = '', description = '', image = '', type = 'website', noindex = false, jsonLd = null, ready = true }) {
  const { settings } = useSite();
  const site = settings.site_name || 'நுட்பம்';
  const desc = clip(description || settings.seo_description || '');
  const ld = jsonLd ? JSON.stringify(jsonLd) : '';
  useEffect(() => {
    if (!ready) return;
    const full = title ? `${title} | ${site}` : `${site}: தமிழில் தொழில்நுட்பமும் அறிவியலும்`;
    const url = ORIGIN + window.location.pathname;
    const img = image || `${ORIGIN}/og-image.png`;
    document.title = full;
    setMeta('name', 'description', desc);
    setMeta('name', 'robots', noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large');
    setLink('canonical', noindex ? '' : url);
    setMeta('property', 'og:site_name', site);
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:title', title || site);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:image', img);
    setMeta('property', 'og:locale', 'ta_IN');
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', title || site);
    setMeta('name', 'twitter:description', desc);
    setMeta('name', 'twitter:image', img);
    // Google Analytics (only when the server set GA_MEASUREMENT_ID): one page view per address,
    // sent after the right title is in place. See /ga.js on the server.
    if (window.gtag && lastView !== window.location.pathname) {
      lastView = window.location.pathname;
      window.gtag('event', 'page_view', { page_location: window.location.href, page_title: full });
    }
    let s = document.getElementById('ld-json');
    if (!ld) { s?.remove(); return; }
    if (!s) { s = document.createElement('script'); s.type = 'application/ld+json'; s.id = 'ld-json'; document.head.appendChild(s); }
    s.textContent = ld;
  }, [title, desc, image, type, noindex, ld, ready, site]);
}
