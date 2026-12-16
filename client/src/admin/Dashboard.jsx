import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { admin } from '../api.js';

export default function Dashboard() {
  const [s, setS] = useState(null); const [posts, setPosts] = useState([]);
  useEffect(() => { admin.stats().then(setS).catch(() => {}); admin.posts().then((p) => setPosts(p.slice(0, 8))).catch(() => {}); }, []);
  const stat = (n, l, hot) => <div className={`stat ${hot ? 'hot' : ''}`}><b>{n ?? '…'}</b><span>{l}</span></div>;
  return (<>
    <div className="hd"><h1>டாஷ்போர்டு</h1><Link className="btn" to="/admin/new">+ புதிய கட்டுரை</Link></div>
    <div className="stats">{stat(s?.total, 'மொத்தக் கட்டுரைகள்')}{stat(s?.published, 'வெளியிடப்பட்டவை')}{stat(s?.drafts, 'வரைவுகள்')}{stat(s?.categories, 'பிரிவுகள்', true)}</div>
    <div className="stats">{stat(s?.messages, 'தொடர்புச் செய்திகள்')}{stat(s?.subscribers, 'செய்தி மடல் சந்தாதாரர்கள்')}</div>
    <div className="pnl"><h2>சமீபத்திய கட்டுரைகள்</h2>
      <div className="scroll"><table><thead><tr><th>தலைப்பு</th><th>பிரிவு</th><th>நிலை</th><th>பார்வைகள்</th></tr></thead><tbody>
        {posts.map((p) => <tr key={p.id}><td className="t"><Link to={`/admin/edit/${p.id}`}>{p.title}</Link></td><td>{p.categories?.name_ta}</td><td><span className={`pill ${p.status === 'published' ? 'pub' : 'dr'}`}>{p.status === 'published' ? 'வெளியானது' : p.status === 'scheduled' ? 'திட்டமிட்டது' : 'வரைவு'}</span></td><td>{p.views}</td></tr>)}
      </tbody></table></div></div>
  </>);
}
