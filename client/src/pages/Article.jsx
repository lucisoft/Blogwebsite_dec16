import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { api } from '../api.js';
import AdSlot from '../components/AdSlot.jsx';
import { Card, Cover, Li, Meta } from '../components/Posts.jsx';

function Body({ html }) {
  // second layer of XSS protection (the server already cleaned it). Ad goes after paragraph 2.
  const parts = useMemo(() => DOMPurify.sanitize(html, { USE_PROFILES: { html: true } }).split('</p>'), [html]);
  const cut = Math.min(2, parts.length - 1);
  const before = parts.slice(0, cut).join('</p>') + (cut ? '</p>' : '');
  const after = parts.slice(cut).join('</p>');
  return (<><div className="body" dangerouslySetInnerHTML={{ __html: before }} />
    {cut > 0 && <AdSlot name="in-article" cls="inart" />}
    <div className="body" dangerouslySetInnerHTML={{ __html: after }} /></>);
}

export default function Article() {
  const { slug } = useParams();
  const [d, setD] = useState(null); const [miss, setMiss] = useState(false); const [mine, setMine] = useState(0);
  useEffect(() => {
    setD(null); setMiss(false); setMine(0);
    api.post(slug).then((r) => { setD(r); document.title = `${r.post.title} | நுட்பம்`; }).catch(() => setMiss(true));
    const t = setTimeout(() => api.view(slug), 3000); // count a read only after 3 seconds
    return () => clearTimeout(t);
  }, [slug]);

  if (miss) return <div className="wrap"><section className="page"><h1>கட்டுரை கிடைக்கவில்லை</h1><p><Link to="/">முகப்புக்குத் திரும்பு</Link></p></section></div>;
  if (!d) return <div className="wrap"><p className="box" style={{ marginTop: 16 }}>ஏற்றுகிறது…</p></div>;
  const p = d.post;
  const rate = async (n) => { setMine(n); try { await api.rate(slug, n); } catch {} };

  return (
    <div className="wrap lay">
      <article className="box article">
        <div className="crumb"><Link to="/" style={{ color: 'var(--red)' }}>முகப்பு</Link> › <Link to={`/c/${p.categories?.slug}`} style={{ color: 'var(--red)' }}>{p.categories?.name_ta}</Link></div>
        <h1>{p.title}</h1><Meta p={p} /> <span className="meta">· {p.read_minutes} நிமிட வாசிப்பு · {p.views} பார்வைகள்</span>
        <div className="hero"><Cover post={p} /></div>
        {p.summary && <p><strong>{p.summary}</strong></p>}
        <Body html={p.body} />
        <div className="stars"><b>இந்தக் கட்டுரையை மதிப்பிடுங்கள்</b>
          <span className="st">{[1, 2, 3, 4, 5].map((n) => <button key={n} className={n <= (mine || Math.round(p.rating_avg)) ? 'on' : ''} onClick={() => rate(n)} aria-label={`${n} நட்சத்திரம்`}>★</button>)}</span>
          <small>{p.rating_count ? `சராசரி ${Number(p.rating_avg).toFixed(1)} · ${p.rating_count} மதிப்பீடுகள்` : 'முதல் மதிப்பீட்டை இடுங்கள்'}</small></div>

        {d.related.length > 0 && <><h2>தொடர்புடைய கட்டுரைகள்</h2><div className="g22">{d.related.slice(0, 4).map((x) => <Card key={x.id} p={x} />)}</div></>}
        <div className="recs">
          <div><h2>அதிக மதிப்பீடு பெற்றவை</h2><div>{d.topRated.map((x) => <Li key={x.id} p={x} />)}{!d.topRated.length && <p className="meta">இன்னும் மதிப்பீடுகள் இல்லை.</p>}</div></div>
          <div><h2>அதிகம் படித்தவை</h2><div>{d.mostRead.map((x) => <Li key={x.id} p={x} />)}</div></div>
        </div>
      </article>
      <aside className="rail"><AdSlot name="sidebar-rect" cls="rect" /><AdSlot name="sidebar-tall" cls="tall" /></aside>
    </div>
  );
}
