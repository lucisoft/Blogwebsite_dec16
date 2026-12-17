import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const Ctx = createContext({ settings: {}, slots: {}, categories: [], consent: null, setConsent: () => {} });
export const useSite = () => useContext(Ctx);

export function SiteProvider({ children }) {
  const [state, set] = useState({ settings: {}, slots: {}, categories: [] });
  const [consent, setConsentState] = useState(() => { try { return localStorage.getItem('ck'); } catch { return null; } });

  useEffect(() => {
    Promise.all([api.site(), api.categories()]).then(([s, c]) => set({ ...s, categories: c })).catch(() => {});
  }, []);

  const setConsent = (v) => {
    try { localStorage.setItem('ck', v); } catch {}
    setConsentState(v);
    // tell Google Analytics (if on) about the visitor's choice
    const g = v === 'n' ? 'denied' : 'granted';
    window.gtag?.('consent', 'update', { analytics_storage: g, ad_storage: g, ad_user_data: g, ad_personalization: g });
  };

  // Load the AdSense script once we know the publisher id and the visitor has not refused.
  // For EEA/UK/Switzerland visitors, replace the simple banner with Google's certified CMP (see README).
  useEffect(() => {
    const pid = state.settings.publisher_id;
    if (!pid || consent === 'n' || document.getElementById('adsense-js')) return;
    const s = document.createElement('script');
    s.id = 'adsense-js'; s.async = true; s.crossOrigin = 'anonymous';
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${pid}`;
    document.head.appendChild(s);
  }, [state.settings.publisher_id, consent]);

  return <Ctx.Provider value={{ ...state, consent, setConsent }}>{children}</Ctx.Provider>;
}
