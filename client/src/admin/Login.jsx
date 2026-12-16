import { useState } from 'react';
import { supabase } from '../supabase.js';
import { admin } from '../api.js';

export default function Login({ note, onDone }) {
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
    if (error) { setErr('மின்னஞ்சல் அல்லது கடவுச்சொல் தவறு.'); setBusy(false); return; }
    try { await admin.start(); onDone(); }
    catch (e2) { await supabase.auth.signOut(); setErr(e2.code === 'not_an_admin' ? 'இந்தக் கணக்குக்கு நிர்வாக அனுமதி இல்லை.' : 'உள்நுழைய முடியவில்லை. மீண்டும் முயலுங்கள்.'); setBusy(false); }
  };
  return (
    <div className="adm-wrap" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
      <form className="box" style={{ width: 'min(380px,100%)', display: 'grid', gap: 14 }} onSubmit={submit}>
        <div className="hd" style={{ margin: 0 }}><h2>நிர்வாகி உள்நுழைவு</h2></div>
        {note === 'idle' && <p className="ok" style={{ display: 'block' }}>செயல்பாடு இல்லாததால் பாதுகாப்புக்காக வெளியேற்றப்பட்டீர்கள். மீண்டும் உள்நுழையுங்கள்.</p>}
        {note === 'config' && <p className="err">VITE_SUPABASE_URL மற்றும் VITE_SUPABASE_ANON_KEY அமைக்கப்படவில்லை (client/.env).</p>}
        <label style={{ display: 'grid', gap: 4, fontWeight: 600 }}>மின்னஞ்சல்<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" /></label>
        <label style={{ display: 'grid', gap: 4, fontWeight: 600 }}>கடவுச்சொல்<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} required autoComplete="current-password" /></label>
        {err && <p className="err">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? '…' : 'உள்நுழை'}</button>
      </form>
    </div>
  );
}
