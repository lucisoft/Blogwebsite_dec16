import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useSite } from '../site.jsx';
import { api } from '../api.js';

const moon = () => {
  const syn = 29.530588853, f = ((((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % syn) + syn) % syn / syn;
  const n = ['அமாவாசை', 'வளர்பிறை பிறை', 'வளர்பிறை', 'வளர்பிறை கூன்', 'பௌர்ணமி', 'தேய்பிறை கூன்', 'தேய்பிறை', 'தேய்பிறை பிறை'];
  return n[Math.round(f * 8) % 8];
};

export function ConsentBanner() {
  const { consent, setConsent } = useSite();
  const [open, setOpen] = useState(false);
  useEffect(() => { const h = () => setOpen(true); window.addEventListener('open-consent', h); return () => window.removeEventListener('open-consent', h); }, []);
  if (consent && !open) return null;
  const pick = (v) => { setConsent(v); setOpen(false); };
  return (
    <div className="ck" role="dialog" aria-label="குக்கீ ஒப்புதல்"><div className="wrap">
      <p><b>உங்கள் தனியுரிமை முக்கியம்.</b> தளத்தை இயக்கவும், விளம்பரங்களைத் தனிப்பயனாக்கவும் நாங்களும் Google உள்ளிட்ட கூட்டாளர்களும் குக்கீகளைப் பயன்படுத்துகிறோம். <Link to="/privacy">மேலும் அறிய</Link></p>
      <div className="btns"><button className="ghost" onClick={() => pick('n')}>மறு</button><button className="btn" onClick={() => pick('y')}>ஏற்கிறேன்</button></div>
    </div></div>
  );
}

export default function Layout() {
  const { categories, settings } = useSite();
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const loc = useLocation();
  const name = settings.site_name || 'நுட்பம்';
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  const menu = categories.filter((c) => c.show_in_menu);
  const search = (e) => { e.preventDefault(); if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`); };

  return (
    <>
      <a className="skip" href="#main">உள்ளடக்கத்துக்குச் செல்</a>
      <div className="util"><div className="wrap">
        <span>{new Date().toLocaleDateString('ta-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
        <span className="pl">நிலா: <b>{moon()}</b></span>
      </div></div>
      <div className="lg"><div className="wrap"><Link className="logo" to="/" aria-label={`${name} முகப்பு`}><b>{name}</b></Link></div></div>
      <nav className="main" aria-label="பிரிவுகள்"><div className="wrap">
        <div className="scroll" id="nav">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'on' : '')}>⌂ முகப்பு</NavLink>
          {menu.map((c) => <NavLink key={c.slug} to={`/c/${c.slug}`} className={({ isActive }) => (isActive ? 'on' : '')}>{c.name_ta}</NavLink>)}
        </div>
        <form className="srch" onSubmit={search} role="search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="தேடுக…" aria-label="தேடுக" maxLength={60} /></form>
      </div></nav>
      <main id="main"><Outlet /></main>
      <footer>
        <div className="wrap fc">
          <div><Link className="logo" to="/"><b>{name}</b></Link><p>தொழில்நுட்பமும் அறிவியலும், எளிய தமிழில். அரசியல் இல்லாத அறிவுத் தளம்.</p></div>
          <div><h3>பிரிவுகள்</h3><ul>{categories.map((c) => <li key={c.slug}><Link to={`/c/${c.slug}`}>{c.name_ta}</Link></li>)}</ul></div>
          <div><h3>தளம்</h3><ul>
            <li><Link to="/about">எங்களைப் பற்றி</Link></li><li><Link to="/contact">தொடர்பு</Link></li>
            <li><Link to="/privacy">தனியுரிமைக் கொள்கை</Link></li><li><Link to="/terms">விதிமுறைகள்</Link></li><li><Link to="/disclaimer">பொறுப்புத் துறப்பு</Link></li>
          </ul></div>
        </div>
        <div className="bt"><div className="wrap"><span>© {new Date().getFullYear()} {name}. அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை.</span>
          <nav><a href="#cookies" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new Event('open-consent')); }}>குக்கீ அமைப்புகள்</a></nav></div></div>
      </footer>
      <ConsentBanner />
    </>
  );
}

export function Newsletter() {
  const [email, setEmail] = useState(''); const [hp, setHp] = useState(''); const [state, setState] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setState('');
    try { await api.newsletter({ email, website: hp }); setState('ok'); setEmail(''); } catch { setState('err'); }
  };
  return (
    <section className="box news"><div className="hd"><h2>செய்தி மடல்</h2></div>
      <p>வாரம் ஒருமுறை சிறந்த கட்டுரைகள் உங்கள் மின்னஞ்சலுக்கு.</p>
      <form onSubmit={submit}>
        <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required placeholder="மின்னஞ்சல்" aria-label="மின்னஞ்சல்" maxLength={120} />
        <input value={hp} onChange={(e) => setHp(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: -9999 }} name="website" />
        <button className="btn">சேர்</button>
      </form>
      {state === 'ok' && <p className="ok" style={{ display: 'block' }}>நன்றி! சேர்க்கப்பட்டது.</p>}
      {state === 'err' && <p className="err">பிழை. சிறிது நேரம் கழித்து முயலுங்கள்.</p>}
    </section>
  );
}
