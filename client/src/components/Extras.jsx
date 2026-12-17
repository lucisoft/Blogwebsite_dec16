import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSite } from '../site.jsx';
import { Head, Cover, Meta } from './Posts.jsx';

/* ---------- moon phase (computed on the device, no network) ---------- */
const SYNODIC = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14); // a known new moon
export const moonPhase = (date = new Date()) => {
  const age = (((date.getTime() - NEW_MOON) / 86400000) % SYNODIC + SYNODIC) % SYNODIC;
  const frac = age / SYNODIC;
  const lit = Math.round((1 - Math.cos(2 * Math.PI * frac)) / 2 * 100);
  const names = ['அமாவாசை', 'வளர்பிறை (பிறை)', 'முதல் கால்', 'வளர்பிறை (பெரியது)', 'பௌர்ணமி', 'தேய்பிறை (பெரியது)', 'கடைசி கால்', 'தேய்பிறை (பிறை)'];
  return { age: Math.round(age * 10) / 10, lit, name: names[Math.floor(((frac * 8) + 0.5) % 8)], emoji: ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'][Math.floor(((frac * 8) + 0.5) % 8)] };
};

const WMO = (c) => (c === 0 ? '☀️ தெளிவு' : c <= 3 ? '⛅ மேகமூட்டம்' : c <= 48 ? '🌫️ பனிமூட்டம்' : c <= 67 ? '🌧️ மழை' : c <= 77 ? '❄️ பனி' : c <= 82 ? '🌦️ சாரல்' : '⛈️ இடியுடன் மழை');

/* ---------- weather (free Open-Meteo, no key) + moon ---------- */
export function WeatherMoon() {
  // The weather service can be slow (seconds), so the last answer is kept for 30 minutes.
  const KEY = 'wx-chennai';
  const [w, setW] = useState(() => { try { const c = JSON.parse(localStorage.getItem(KEY)); return c && Date.now() - c.at < 30 * 60_000 ? c.w : null; } catch { return null; } });
  const moon = useMemo(() => moonPhase(), []);
  useEffect(() => {
    if (w) return;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 10_000);
    fetch('https://api.open-meteo.com/v1/forecast?latitude=13.08&longitude=80.27&current=temperature_2m,weather_code&timezone=auto', { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { setW(j.current); try { localStorage.setItem(KEY, JSON.stringify({ w: j.current, at: Date.now() })); } catch {} }).catch(() => {});
    return () => { clearTimeout(t); ctl.abort(); };
  }, []);
  return (
    <section className="box wx"><Head title="வானிலை · நிலா" />
      <div className="wxg">
        <div><div className="big">{w ? `${Math.round(w.temperature_2m)}°C` : '—'}</div><div className="sub">சென்னை · {w ? WMO(w.weather_code) : 'ஏற்றுகிறது…'}</div></div>
        <div className="moon" title={`நிலா வயது ${moon.age} நாள்`}><span aria-hidden="true">{moon.emoji}</span><div className="sub">{moon.name}<br />ஒளிரும் பகுதி {moon.lit}%</div></div>
      </div>
    </section>
  );
}

/* ---------- weekly digest band (e-magazine style, real data) ---------- */
export function Digest({ list }) {
  if (!list?.length) return null;
  const top = list.slice(0, 3);
  return (
    <section className="box mag"><div className="magbar"><b>நுட்பம்</b><span>வாராந்திர டைஜஸ்ட்</span></div>
      <div className="magrow">{top.map((p, i) => (
        <Link key={p.id} className="magcard" to={`/a/${p.slug}`}><span className="no">{i + 1}</span><div className="th"><Cover post={p} /></div>
          <span className="t3 clamp">{p.title}</span><Meta p={p} /></Link>))}</div>
    </section>
  );
}

/* ---------- video section: shows posts tagged "video" / "வீடியோ" ---------- */
export function Videos({ list }) {
  const v = (list || []).filter((p) => (p.tags || []).some((t) => /video|வீடியோ/i.test(t))).slice(0, 4);
  if (!v.length) return null;
  return (
    <section className="box"><Head title="வீடியோ" />
      <div className="vrow">{v.map((p) => (
        <Link key={p.id} to={`/a/${p.slug}`} className="vid"><div className="th"><Cover post={p} /><span className="play" aria-hidden="true">▶</span></div><span className="t3 clamp">{p.title}</span></Link>))}</div>
    </section>
  );
}

/* ---------- games zone: a Tamil science quiz ---------- */
const QUIZ = [
  ['சூரிய குடும்பத்தில் மிகப்பெரிய கோள் எது?', ['செவ்வாய்', 'வியாழன்', 'சனி', 'புதன்'], 1],
  ['நிலவு பூமியை ஒரு முறை சுற்ற ஏறத்தாழ எத்தனை நாட்கள் ஆகும்?', ['7', '14', '27', '90'], 2],
  ['கணினியில் தகவலின் மிகச் சிறிய அலகு எது?', ['பைட்', 'பிட்', 'பிக்சல்', 'ஹெர்ட்ஸ்'], 1],
  ['இஸ்ரோவின் சந்திரயான்-3 நிலவில் எந்தப் பகுதியில் இறங்கியது?', ['வட துருவம்', 'நடுக்கோடு', 'தென் துருவப் பகுதி', 'பின்புறம்'], 2],
  ['நீரின் வேதிக் குறியீடு எது?', ['CO2', 'H2O', 'O2', 'NaCl'], 1],
];
export function GamesZone() {
  const [i, setI] = useState(0); const [score, setScore] = useState(0); const [pick, setPick] = useState(null);
  const done = i >= QUIZ.length;
  const answer = (k) => { if (pick !== null) return; setPick(k); if (k === QUIZ[i][2]) setScore((s) => s + 1); };
  const next = () => { setPick(null); setI((x) => x + 1); };
  const again = () => { setI(0); setScore(0); setPick(null); };
  return (
    <section className="box games"><Head title="விளையாட்டுத் திடல்: அறிவியல் வினாடி வினா" />
      {done ? (
        <div className="qres"><div className="big">{score} / {QUIZ.length}</div><p>{score >= 4 ? 'அருமை! நீங்கள் அறிவியல் நிபுணர்.' : 'நல்ல முயற்சி! மீண்டும் முயலுங்கள்.'}</p><button className="chip on" onClick={again}>மீண்டும் விளையாடு</button></div>
      ) : (
        <div className="q"><div className="qn">கேள்வி {i + 1} / {QUIZ.length}</div><h3>{QUIZ[i][0]}</h3>
          <div className="qopts">{QUIZ[i][1].map((o, k) => (
            <button key={o} onClick={() => answer(k)} className={`chip ${pick === null ? '' : k === QUIZ[i][2] ? 'qok' : k === pick ? 'qbad' : ''}`} aria-pressed={pick === k}>{o}</button>))}</div>
          {pick !== null && <button className="chip on" onClick={next} style={{ marginTop: 10 }}>{i + 1 === QUIZ.length ? 'முடிவைப் பார்' : 'அடுத்தது ›'}</button>}
        </div>
      )}
    </section>
  );
}

/* ---------- YouTube + app promo: appear only when set in Admin > Settings ---------- */
export function YouTubeRow() {
  const { settings } = useSite();
  if (!settings.youtube_url) return null;
  return (
    <section className="box yt"><Head title="எங்கள் YouTube சேனல்" />
      <p>விண்வெளி, AI, கேஜெட்ஸ் பற்றிய தமிழ் வீடியோக்களை எங்கள் சேனலில் பாருங்கள்.</p>
      <a className="chip on" href={settings.youtube_url} target="_blank" rel="noopener noreferrer">YouTube-ல் பார் ›</a>
    </section>
  );
}
export function AppPromo() {
  const { settings } = useSite();
  if (!settings.app_url) return null;
  return (
    <section className="box app"><b>நுட்பம் மொபைல் ஆப்</b><p>புதிய கட்டுரைகளை உடனே படியுங்கள்.</p>
      <a className="chip on" href={settings.app_url} target="_blank" rel="noopener noreferrer">பதிவிறக்கு ›</a></section>
  );
}
