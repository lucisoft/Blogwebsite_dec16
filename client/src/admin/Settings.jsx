import { useEffect, useState } from 'react';
import { admin } from '../api.js';

export default function Settings() {
  const [f, setF] = useState(null); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { admin.ads().then((r) => setF(r.settings)).catch(() => setErr('ஏற்ற முடியவில்லை')); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try { await admin.saveSettings({ site_name: f.site_name, contact_email: f.contact_email, seo_description: f.seo_description }); setMsg('சேமிக்கப்பட்டது'); }
    catch (x) { setErr((x.details || [x.code]).join(' · ')); }
  };
  if (!f) return <p>{err || 'ஏற்றுகிறது…'}</p>;
  return (<>
    <div className="hd"><h1>அமைப்புகள்</h1></div>{err && <p className="err">{err}</p>}{msg && <p className="ok" style={{ display: 'block' }}>{msg}</p>}
    <form className="pnl" style={{ display: 'grid', gap: 12, maxWidth: 640 }} onSubmit={save}>
      <label>தளப் பெயர்<input value={f.site_name || ''} onChange={set('site_name')} maxLength={60} /></label>
      <label>தொடர்பு மின்னஞ்சல்<input type="email" value={f.contact_email || ''} onChange={set('contact_email')} /></label>
      <label>முகப்பு SEO விளக்கம்<textarea rows={3} value={f.seo_description || ''} onChange={set('seo_description')} maxLength={300} /></label>
      <button className="btn">சேமி</button>
      <p className="sample">நிர்வாகிகளைச் சேர்க்க README-யில் உள்ள படியைப் பாருங்கள். தானியங்கி வெளியேற்ற நேரம் server/.env-ல் ADMIN_IDLE_MINUTES.</p>
    </form></>);
}
