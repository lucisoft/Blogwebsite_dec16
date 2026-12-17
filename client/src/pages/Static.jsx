import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { api } from '../api.js';
import { useSite } from '../site.jsx';
import * as legal from '../legal.js';
import { useSeo } from '../seo.js';

const TITLES = { about: 'எங்களைப் பற்றி', privacy: 'தனியுரிமைக் கொள்கை', terms: 'விதிமுறைகள்', disclaimer: 'பொறுப்புத் துறப்பு' };

const DESCS = {
  about: 'இந்தத் தளம், அதன் நோக்கம் மற்றும் ஆசிரியர் பற்றி.',
  privacy: 'நாங்கள் சேகரிக்கும் தகவல்கள், குக்கீகள், Google AdSense விளம்பரங்கள் மற்றும் உங்கள் உரிமைகள்.',
  terms: 'இந்தத் தளத்தைப் பயன்படுத்துவதற்கான விதிமுறைகள் மற்றும் நிபந்தனைகள்.',
  disclaimer: 'இந்தத் தளத்தின் தகவல்கள் பற்றிய பொறுப்புத் துறப்பு.',
};
const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

/** Fills the placeholders in legal.js with the real details from Admin > Settings. */
export const fillLegal = (text, settings) => {
  const site = esc(settings.site_name || 'நுட்பம்');
  const email = settings.contact_email ? `<a href="mailto:${esc(settings.contact_email)}">${esc(settings.contact_email)}</a>` : 'தொடர்புப் பக்கத்தில் உள்ள';
  const author = settings.owner_name
    ? `<h2>ஆசிரியர்</h2><p><strong>${esc(settings.owner_name)}</strong></p>${settings.owner_bio ? `<p>${esc(settings.owner_bio)}</p>` : ''}`
    : '';
  const date = new Date(legal.LEGAL_UPDATED).toLocaleDateString('ta-IN', { year: 'numeric', month: 'long', day: 'numeric' });
  return text.replaceAll('__SITE__', site).replaceAll('__EMAIL__', email).replaceAll('__AUTHOR__', author).replaceAll('__DATE__', date);
};

export function Static({ page }) {
  const nav = useNavigate();
  const { settings } = useSite();
  useSeo({ title: TITLES[page], description: DESCS[page] });
  const html = fillLegal(legal[page], settings);
  // keep in-site links inside the app (no full page reload)
  const click = (e) => { const a = e.target.closest('a'); const h = a?.getAttribute('href'); if (h && h.startsWith('/')) { e.preventDefault(); nav(h); } };
  return (
    <div className="wrap"><section className="page" onClick={click}>
      <div className="crumb"><Link to="/">முகப்பு</Link> › {TITLES[page]}</div>
      <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html, { ADD_ATTR: ['target'] }) }} />
    </section></div>
  );
}

export function Contact() {
  const { settings } = useSite();
  const [f, setF] = useState({ name: '', email: '', subject: '', message: '', website: '' });
  const [s, setS] = useState('');
  useSeo({ title: 'தொடர்பு', description: 'கருத்துகள், திருத்தங்கள், கட்டுரை யோசனைகள் அல்லது விளம்பர விசாரணைகளுக்கு எங்களைத் தொடர்பு கொள்ளுங்கள்.' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setS('');
    try { await api.contact(f); setS('ok'); setF({ name: '', email: '', subject: '', message: '', website: '' }); } catch { setS('err'); }
  };
  return (
    <div className="wrap"><section className="page">
      <div className="crumb"><Link to="/">முகப்பு</Link> › தொடர்பு</div>
      <h1>எங்களைத் தொடர்பு கொள்ள</h1>
      <p>கருத்துகள், திருத்தங்கள், கட்டுரை யோசனைகள் அல்லது விளம்பர விசாரணைகளுக்கு கீழே உள்ள படிவத்தைப் பயன்படுத்துங்கள்.</p>
      {settings.contact_email && <p><strong>மின்னஞ்சல்:</strong> {settings.contact_email}</p>}
      <form className="cform" onSubmit={submit}>
        <label>பெயர்<input value={f.name} onChange={set('name')} required maxLength={80} autoComplete="name" /></label>
        <label>மின்னஞ்சல்<input type="email" value={f.email} onChange={set('email')} required maxLength={120} autoComplete="email" /></label>
        <label>தலைப்பு<input value={f.subject} onChange={set('subject')} maxLength={120} /></label>
        <label>செய்தி<textarea rows={5} value={f.message} onChange={set('message')} required minLength={5} maxLength={3000} /></label>
        <input value={f.website} onChange={set('website')} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: -9999 }} />
        <div><button className="btn">அனுப்பு</button></div>
        {s === 'ok' && <p className="ok" style={{ display: 'block' }}>நன்றி! உங்கள் செய்தி கிடைத்தது.</p>}
        {s === 'err' && <p className="err">அனுப்ப முடியவில்லை. சிறிது நேரம் கழித்து முயலுங்கள்.</p>}
      </form>
    </section></div>
  );
}
