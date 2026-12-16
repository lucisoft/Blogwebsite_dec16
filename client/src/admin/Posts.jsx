import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { admin } from '../api.js';

const label = { published: 'வெளியானது', scheduled: 'திட்டமிட்டது', draft: 'வரைவு' };

export default function Posts({ me }) {
  const [posts, setPosts] = useState([]); const [q, setQ] = useState(''); const [st, setSt] = useState(''); const [err, setErr] = useState('');
  const load = () => admin.posts().then(setPosts).catch(() => setErr('ஏற்ற முடியவில்லை'));
  useEffect(() => { load(); }, []);
  const del = async (p) => { if (!window.confirm(`“${p.title}” நீக்கவா?`)) return; try { await admin.delPost(p.id); load(); } catch { setErr('நீக்க முடியவில்லை'); } };
  const list = posts.filter((p) => p.title.toLowerCase().includes(q.toLowerCase()) && (!st || p.status === st));
  return (<>
    <div className="hd"><h1>கட்டுரைகள்</h1><Link className="btn" to="/admin/new">+ புதிய கட்டுரை</Link></div>
    <div className="pnl">
      <div className="btns" style={{ marginBottom: 12 }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="தலைப்பில் தேடு" style={{ maxWidth: 260 }} aria-label="தேடு" />
        <select value={st} onChange={(e) => setSt(e.target.value)} style={{ maxWidth: 180 }} aria-label="நிலை"><option value="">அனைத்து நிலைகள்</option><option value="published">வெளியானது</option><option value="scheduled">திட்டமிட்டது</option><option value="draft">வரைவு</option></select>
      </div>
      {err && <p className="err">{err}</p>}
      <div className="scroll"><table className="stack"><thead><tr><th>தலைப்பு</th><th>பிரிவு</th><th>நிலை</th><th>பார்வைகள்</th><th>மதிப்பீடு</th><th>செயல்</th></tr></thead><tbody>
        {list.map((p) => <tr key={p.id}><td className="t">{p.title}</td><td>{p.categories?.name_ta}</td>
          <td><span className={`pill ${p.status === 'published' ? 'pub' : 'dr'}`}>{label[p.status]}</span></td><td>{p.views}</td><td>{p.rating_count ? `★ ${Number(p.rating_avg).toFixed(1)}` : '—'}</td>
          <td><div className="act"><Link className="ghost" to={`/admin/edit/${p.id}`}>திருத்து</Link>{me.role !== 'writer' && <button onClick={() => del(p)}>நீக்கு</button>}</div></td></tr>)}
      </tbody></table></div>
      {!list.length && <p>கட்டுரைகள் இல்லை.</p>}
    </div></>);
}
