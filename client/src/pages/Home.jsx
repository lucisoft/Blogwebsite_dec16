import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, peek, paths } from '../api.js';
import { useSite } from '../site.jsx';
import { useSeo, ORIGIN } from '../seo.js';
import AdSlot from '../components/AdSlot.jsx';
import { Card, Row, Li, Overlay, Numbered, Head, Cover, Meta, Skeleton } from '../components/Posts.jsx';
import { Newsletter } from '../components/Layout.jsx';
import { WeatherMoon, Digest, Videos, GamesZone, YouTubeRow, AppPromo } from '../components/Extras.jsx';

const MAX_PAGES = 3; // after 3 loads the feed stops and the footer becomes reachable

function Feed() {
  const [items, setItems] = useState([]); const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false); const [done, setDone] = useState(false);
  const end = useRef(null);
  // A ref, not state, guards loading: the observer can fire twice before React re-renders,
  // which used to load the same page twice (duplicate cards, jumping layout).
  const st = useRef({ busy: false, done: false, page: 0 });
  const load = async () => {
    const s = st.current;
    if (s.busy || s.done) return;
    s.busy = true; setBusy(true);
    try {
      const n = s.page + 1;
      const r = await api.posts({ page: n, limit: 9 });
      setItems((x) => { const seen = new Set(x.map((p) => p.id)); return [...x, ...r.items.filter((p) => !seen.has(p.id))]; });
      s.page = n; setPage(n);
      if (n >= MAX_PAGES || (n - 1) * 9 + r.items.length >= r.total) { s.done = true; setDone(true); }
    } catch { s.done = true; setDone(true); }
    s.busy = false; setBusy(false);
  };
  useEffect(() => {
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) load(); }, { rootMargin: '300px' });
    if (end.current) io.observe(end.current);
    return () => io.disconnect();
  }, []);
  const stopped = done && page >= MAX_PAGES;
  return (
    <section className="box">
      <Head title="சமீபத்திய கட்டுரைகள்" />
      <div className="grid">
        {items.map((p, i) => (<FeedItem key={p.id} p={p} adAfter={i === 5} />))}
      </div>
      <div ref={end} className="morebar" aria-live="polite">
        {busy && <><span className="spin" />மேலும் கட்டுரைகள் ஏற்றப்படுகின்றன…</>}
        {stopped && <>இன்றைய கட்டுரைகள் அவ்வளவுதான்.<div className="rm"><Link to="/c/technology">பழைய கட்டுரைகள் ›</Link></div></>}
      </div>
    </section>
  );
}
const FeedItem = ({ p, adAfter }) => (<><Card p={p} />{adAfter && <div style={{ gridColumn: '1/-1' }}><AdSlot name="in-feed" cls="feed" /></div>}</>);

export default function Home() {
  const { settings } = useSite();
  // Start from cached data when the visitor comes back, so the page never blanks out.
  const [d, setD] = useState(() => peek(paths.home) || null); const [err, setErr] = useState(false); const [kind, setKind] = useState('all');
  useEffect(() => { api.home().then(setD).catch(() => setErr(true)); }, []); // load once, not again when settings arrive
  useSeo({ jsonLd: { '@context': 'https://schema.org', '@type': 'WebSite', name: settings.site_name || 'நுட்பம்', url: `${ORIGIN}/`, inLanguage: 'ta',
    potentialAction: { '@type': 'SearchAction', target: `${ORIGIN}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' } } });

  const byCat = useMemo(() => {
    if (!d) return [];
    return d.categories.map((c) => ({ c, list: d.latest.filter((p) => p.categories?.slug === c.slug) })).filter((x) => x.list.length);
  }, [d]);

  if (err) return <div className="wrap"><p className="box" style={{ marginTop: 16 }}>தரவை ஏற்ற முடியவில்லை. சிறிது நேரம் கழித்து முயலுங்கள்.</p></div>;
  if (!d) return <div className="wrap"><section className="box" style={{ marginTop: 16 }}><Skeleton hero cards={6} /></section></div>;
  if (!d.latest.length) return <div className="wrap"><p className="box" style={{ marginTop: 16 }}>இன்னும் கட்டுரைகள் இல்லை.</p></div>;

  const [lead, ...rest] = d.latest;
  const special = d.latest.filter((p) => kind === 'all' || p.kind === kind).slice(0, 5);
  const trending = [...d.latest].sort((a, b) => b.views - a.views).slice(0, 6);

  return (
    <>
      <div className="trow"><div className="wrap"><span className="ttag">டிரெண்டிங்</span>
        <div className="scroll">{d.categories.map((c) => <Link key={c.slug} className="chip" to={`/c/${c.slug}`}>{c.name_ta}</Link>)}</div></div></div>

      <div className="wrap lay">
        <div className="col">
          <section className="box"><Head title="முக்கியச் செய்திகள்" />
            <Link to={`/a/${lead.slug}`} className="brk"><div className="th"><Cover post={lead} /></div>
              <div><span className="cat">{lead.categories?.name_ta}</span><h3>{lead.title}</h3><p>{lead.summary}</p><Meta p={lead} /></div></Link>
            <div className="sm4">{rest.slice(0, 4).map((p) => <Row key={p.id} p={p} />)}</div>
          </section>
          <AdSlot name="top-leaderboard" cls="lb" />
        </div>
        <aside className="rail">
          <WeatherMoon />
          <section className="box"><Head title="அதிகம் படித்தவை" /><Numbered list={d.mostRead} /></section>
          <AdSlot name="sidebar-rect" cls="rect" />
        </aside>
      </div>

      <div className="wrap lay">
        <div className="col">
          {byCat.slice(0, 3).map(({ c, list }) => (
            <section className="box" key={c.slug}><Head title={c.name_ta} to={`/c/${c.slug}`} />
              <div className="cbig"><Overlay p={list[0]} /><div className="g22">{list.slice(1, 5).map((p) => <Card key={p.id} p={p} />)}</div></div>
            </section>
          ))}

          <Digest list={d.mostRead} />

          <section className="box lav"><Head title="முக்கிய அப்டேட்கள்" />
            <div className="car"><div className="scroll">{d.latest.slice(5, 14).map((p) => (
              <Link className="it" key={p.id} to={`/a/${p.slug}`}><div className="th"><Cover post={p} /></div><span className="t3 clamp">{p.title}</span><Meta p={p} /></Link>))}</div></div>
          </section>

          <section className="box"><Head title="டிரெண்டிங்" />
            <div className="cl">{trending.map((p) => (<Link key={p.id} to={`/a/${p.slug}`}><div className="th"><Cover post={p} /></div><div><span className="t3 clamp">{p.title}</span><Meta p={p} /></div></Link>))}</div></section>

          <section className="box"><div className="hd"><h2>சிறப்புக் கட்டுரைகள்</h2>
            <div className="tabs">{[['all', 'அனைத்தும்'], ['explain', 'விளக்கம்'], ['guide', 'வழிகாட்டி'], ['review', 'விமர்சனம்']].map(([k, t]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{t}</button>)}</div></div>
            <div className="spc">{special.map((p) => <Card key={p.id} p={p} />)}</div></section>

          {byCat.slice(3).map(({ c, list }) => (
            <section className="box" key={c.slug}><Head title={c.name_ta} to={`/c/${c.slug}`} />
              <div className="cbig"><Overlay p={list[0]} /><div className="g22">{list.slice(1, 5).map((p) => <Card key={p.id} p={p} />)}</div></div>
            </section>
          ))}

          <Videos list={d.latest} />
          <GamesZone />
          <YouTubeRow />

          <Feed />
        </div>
        <aside className="rail">
          <AdSlot name="sidebar-tall" cls="tall" />
          <Newsletter />
          <AppPromo />
          <section className="box"><Head title="தலைப்புகள்" /><div className="scroll" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{d.categories.map((c) => <Link key={c.slug} className="chip" to={`/c/${c.slug}`}>{c.name_ta}</Link>)}</div></section>
        </aside>
      </div>
    </>
  );
}
