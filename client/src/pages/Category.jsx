import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { api, peek, paths } from '../api.js';
import { useSite } from '../site.jsx';
import { useSeo, ORIGIN } from '../seo.js';
import AdSlot from '../components/AdSlot.jsx';
import { Card, Head, Skeleton } from '../components/Posts.jsx';

// Used for /c/:slug and /search?q=
export default function Category({ search = false }) {
  const { slug } = useParams(); const [sp] = useSearchParams(); const q = sp.get('q') || '';
  const { categories } = useSite();
  const [items, setItems] = useState([]); const [page, setPage] = useState(1); const [total, setTotal] = useState(0); const [loading, setLoading] = useState(true);
  const cat = categories.find((c) => c.slug === slug);
  const title = search ? `“${q}” தொடர்பானவை` : cat?.name_ta || '';

  const query = (n) => ({ page: n, limit: 12, ...(search ? { q } : { category: slug }) });
  const reqId = useRef(0); // ignore answers for a category the visitor already left
  const fetchPage = async (n, replace) => {
    const id = ++reqId.current;
    setLoading(true);
    try {
      const r = await api.posts(query(n));
      if (id !== reqId.current) return;
      setItems((x) => (replace ? r.items : [...x, ...r.items])); setTotal(r.total); setPage(n);
    } catch { if (id === reqId.current && replace) setItems([]); }
    if (id === reqId.current) setLoading(false);
  };
  useEffect(() => {
    const hit = peek(paths.posts(query(1))); // show the cached list at once if we have it
    setItems(hit ? hit.items : []); setTotal(hit ? hit.total : 0);
    fetchPage(1, true);
  }, [slug, q]);
  // search result pages are not indexed (thin, endless variations); category pages are
  useSeo({ title, description: search ? '' : cat?.description || (cat ? `${cat.name_ta}: சமீபத்திய தமிழ்க் கட்டுரைகள்` : ''), noindex: search || (!loading && !items.length), ready: search || !!cat,
    jsonLd: !search && cat ? { '@context': 'https://schema.org', '@type': 'CollectionPage', name: cat.name_ta, url: `${ORIGIN}/c/${cat.slug}`, inLanguage: 'ta' } : null });

  return (
    <div className="wrap lay" id="v-list">
      <section className="box"><Head title={title} />
        {!loading && !items.length && <p>எந்தக் கட்டுரையும் கிடைக்கவில்லை.</p>}
        {loading && !items.length ? <Skeleton cards={6} /> : <div className="grid">{items.map((p) => <Card key={p.id} p={p} />)}</div>}
        {items.length < total && <div className="rm"><button onClick={() => fetchPage(page + 1)} disabled={loading}>மேலும் கட்டுரைகள் ›</button></div>}
      </section>
      {/* no ads on pages without content (AdSense policy) */}
      {items.length > 0 && <aside className="rail"><AdSlot name="sidebar-rect" cls="rect" /><AdSlot name="sidebar-tall" cls="tall" /></aside>}
    </div>
  );
}
