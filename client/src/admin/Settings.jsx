import { useEffect, useState } from 'react';
import { admin } from '../api.js';

export default function Settings() {
  const [f, setF] = useState(null); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { admin.ads().then((r) => setF(r.settings)).catch(() => setErr('ஏற்ற முடியவில்லை')); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try { await admin.saveSettings({ site_name: f.site_name, contact_email: f.contact_email, seo_description: f.seo_description, owner_name: f.owner_name || '', owner_bio: f.owner_bio || '', youtube_url: f.youtube_url || '', app_url: f.app_url || '' }); setMsg('சேமிக்கப்பட்டது'); }
    catch (x) { setErr((x.details || [x.code]).join(' · ')); }
  };
  if (!f) return <p>{err || 'ஏற்றுகிறது…'}</p>;
  return (<>
    <div className="hd"><h1>அமைப்புகள்</h1></div>{err && <p className="err">{err}</p>}{msg && <p className="ok" style={{ display: 'block' }}>{msg}</p>}
    <form className="pnl" style={{ display: 'grid', gap: 12, maxWidth: 640 }} onSubmit={save}>
      <label>தளப் பெயர்<input value={f.site_name || ''} onChange={set('site_name')} maxLength={60} /></label>
      <label>தொடர்பு மின்னஞ்சல்<input type="email" value={f.contact_email || ''} onChange={set('contact_email')} /></label>
      <label>முகப்பு SEO விளக்கம்<textarea rows={3} value={f.seo_description || ''} onChange={set('seo_description')} maxLength={300} /></label>
      <label>உரிமையாளர் / ஆசிரியர் பெயர் (எங்களைப் பற்றி பக்கம், கட்டுரை ஆசிரியர்)<input value={f.owner_name || ''} onChange={set('owner_name')} maxLength={80} /></label>
      <label>ஆசிரியர் அறிமுகம் (2-3 வரிகள்)<textarea rows={3} value={f.owner_bio || ''} onChange={set('owner_bio')} maxLength={600} /></label>
      <label>YouTube சேனல் இணைப்பு (https://… , காலியாக விட்டால் மறைந்துவிடும்)<input value={f.youtube_url || ''} onChange={set('youtube_url')} maxLength={200} placeholder="https://www.youtube.com/@yourchannel" /></label>
      <label>மொபைல் ஆப் இணைப்பு (https://… , காலியாக விட்டால் மறைந்துவிடும்)<input value={f.app_url || ''} onChange={set('app_url')} maxLength={200} /></label>
      <button className="btn">சேமி</button>
      <p className="sample">பயனர்களை "பயனர்கள்" பக்கத்தில் சேர்க்கலாம். தானியங்கி வெளியேற்ற நேரம் server/.env-ல் ADMIN_IDLE_MINUTES.</p>
    </form></>);
}
