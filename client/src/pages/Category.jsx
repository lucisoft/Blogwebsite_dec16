import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useSite } from '../site.jsx';
import AdSlot from '../components/AdSlot.jsx';
import { Card, Head } from '../components/Posts.jsx';

// Used for /c/:slug and /search?q=
export default function Category({ search = false }) {
  const { slug } = useParams(); const [sp] = useSearchParams(); const q = sp.get('q') || '';
  const { categories } = useSite();
  const [items, setItems] = useState([]); const [page, setPage] = useState(1); const [total, setTotal] = useState(0); const [loading, setLoading] = useState(true);
  const cat = categories.find((c) => c.slug === slug);
  const title = search ? `“${q}” தொடர்பானவை` : cat?.name_ta || '';

  const fetchPage = async (n, replace) => {
    setLoading(true);
    try {
      const r = await api.posts({ page: n, limit: 12, ...(search ? { q } : { category: slug }) });
      setItems((x) => (replace ? r.items : [...x, ...r.items])); setTotal(r.total); setPage(n);
    } catch { setItems([]); }
    setLoading(false);
  };
  useEffect(() => { setItems([]); fetchPage(1, true); document.title = title || 'நுட்பம்'; }, [slug, q]);

  return (
    <div className="wrap lay" id="v-list">
      <section className="box"><Head title={title} />
        {!loading && !items.length && <p>எந்தக் கட்டுரையும் கிடைக்கவில்லை.</p>}
        <div className="grid">{items.map((p) => <Card key={p.id} p={p} />)}</div>
        {items.length < total && <div className="rm"><button onClick={() => fetchPage(page + 1)} disabled={loading}>மேலும் கட்டுரைகள் ›</button></div>}
      </section>
      {/* no ads on pages without content (AdSense policy) */}
      {items.length > 0 && <aside className="rail"><AdSlot name="sidebar-rect" cls="rect" /><AdSlot name="sidebar-tall" cls="tall" /></aside>}
    </div>
  );
}
