import { Link } from 'react-router-dom';

export const ago = (iso) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 60) return `${m} நிமிடம் முன்பு`;
  if (m < 1440) return `${Math.round(m / 60)} மணி முன்பு`;
  return new Date(iso).toLocaleDateString('ta-IN', { day: 'numeric', month: 'long', year: 'numeric' });
};

export function Cover({ post }) {
  const c = post.categories || {};
  if (post.cover_url) return <img src={post.cover_url} alt={post.cover_alt || post.title} loading="lazy" className="cover-img" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />;
  return <div className="ph-cover" style={{ background: `linear-gradient(135deg, ${c.color || '#e4232b'}, #161616)` }}>{c.name_ta}</div>;
}

const href = (p) => `/a/${p.slug}`;
export const Meta = ({ p }) => <span className="meta">நுட்பம் குழு · {ago(p.published_at)}{p.rating_count ? ` · ★ ${Number(p.rating_avg).toFixed(1)}` : ''}</span>;

export const Card = ({ p }) => (
  <Link to={href(p)} className="vc2"><div className="th"><Cover post={p} /></div><span className="cat">{p.categories?.name_ta}</span><span className="t3 clamp">{p.title}</span><Meta p={p} /></Link>
);
export const Row = ({ p }) => (
  <Link to={href(p)} className="hi"><div className="th"><Cover post={p} /></div><div><span className="t3 clamp">{p.title}</span><Meta p={p} /></div></Link>
);
export const Li = ({ p }) => (
  <Link to={href(p)} className="li3"><div className="th"><Cover post={p} /></div><span className="t3 clamp">{p.title}</span></Link>
);
export const Overlay = ({ p }) => (
  <Link to={href(p)} className="ov"><div className="bg"><Cover post={p} /></div><div className="tx"><span className="tagr">{p.categories?.name_ta}</span><h3>{p.title}</h3><p>{p.summary}</p></div></Link>
);
export const Numbered = ({ list }) => (
  <ol className="most">{list.map((p, i) => <li key={p.id}><i>{i + 1}</i><Link to={href(p)} className="t3">{p.title}</Link></li>)}</ol>
);
export const Head = ({ title, to }) => (
  <div className="hd"><h2>{title}</h2>{to && <Link className="go" to={to} aria-label="மேலும்">»</Link>}</div>
);
