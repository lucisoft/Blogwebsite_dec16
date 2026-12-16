import { useEffect, useState } from 'react';
import { admin } from '../api.js';

export default function Ads() {
  const [d, setD] = useState(null); const [pid, setPid] = useState(''); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const load = () => admin.ads().then((r) => { setD(r); setPid(r.settings.publisher_id || ''); }).catch(() => setErr('ஏற்ற முடியவில்லை'));
  useEffect(() => { load(); }, []);
  const slot = (key, patch) => setD((x) => ({ ...x, slots: x.slots.map((s) => (s.key === key ? { ...s, ...patch } : s)) }));
  const saveAll = async () => {
    setErr(''); setMsg('');
    try {
      await admin.saveSettings({ publisher_id: pid });
      for (const s of d.slots) await admin.saveSlot(s.key, { slot_id: s.slot_id, enabled: s.enabled });
      setMsg('சேமிக்கப்பட்டது');
    } catch (e) { setErr((e.details || [e.code]).join(' · ')); }
  };
  if (!d) return <p>{err || 'ஏற்றுகிறது…'}</p>;
  return (<>
    <div className="hd"><h1>விளம்பர இடங்கள் (AdSense)</h1><button className="btn" onClick={saveAll}>சேமி</button></div>
    {err && <p className="err">{err}</p>}{msg && <p className="ok" style={{ display: 'block' }}>{msg}</p>}
    <div className="cols"><div style={{ display: 'grid', gap: 16 }}>
      <div className="pnl"><label>AdSense Publisher ID (எ.கா. pub-1234567890123456)<input value={pid} onChange={(e) => setPid(e.target.value.trim())} placeholder="pub-0000000000000000" pattern="(pub-[0-9]{16})?" /></label></div>
      <div className="pnl"><div className="scroll"><table className="stack"><thead><tr><th>இடம்</th><th>அளவு</th><th>பக்கம்</th><th>Slot ID</th><th>நிலை</th></tr></thead><tbody>
        {d.slots.map((s) => <tr key={s.key}><td className="t">{s.label}</td><td>{s.size}</td><td>{s.page}</td>
          <td><input value={s.slot_id} onChange={(e) => slot(s.key, { slot_id: e.target.value.replace(/\D/g, '') })} style={{ width: 150 }} aria-label={`${s.label} slot id`} /></td>
          <td><button className={`tg ${s.enabled ? '' : 'off'}`} role="switch" aria-checked={s.enabled} onClick={() => slot(s.key, { enabled: !s.enabled })} style={{ border: 0 }} aria-label="இயக்கு" /></td></tr>)}
      </tbody></table></div></div>
      <div className="pnl"><h2>ads.txt (தானாக உருவாகும்: /ads.txt)</h2><pre style={{ background: 'var(--bg)', padding: 10, borderRadius: 6, margin: 0 }}>{pid ? `google.com, ${pid}, DIRECT, f08c47fec0942fa0` : '# Publisher ID சேர்த்த பின் இங்கே தெரியும்'}</pre></div></div>
      <div className="pnl"><h2>விதிகள் (தானாகப் பின்பற்றப்படுபவை)</h2><ul className="catl">
        {['விளம்பரங்களுக்கு “விளம்பரங்கள்” லேபிள்', 'மெனு, பொத்தான்களுக்கு அருகில் விளம்பரம் இல்லை', 'உள்ளடக்கம் இல்லாத பக்கங்களில் விளம்பரம் இல்லை', 'ஒரே ஒரு sticky விளம்பரம், desktop மட்டும்', 'Admin, உள்நுழைவு பக்கங்களில் விளம்பரம் இல்லை'].map((t) => <li key={t}><i style={{ background: '#1d7a46' }} /><span style={{ fontWeight: 400 }}>{t}</span></li>)}</ul></div>
    </div></>);
}
