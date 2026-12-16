import { useEffect, useState } from 'react';
import { admin } from '../api.js';

const EMPTY = { slug: '', name_ta: '', color: '#e4232b', sort: 0, show_in_menu: true, description: '' };

export default function Categories({ me }) {
  const [list, setList] = useState([]); const [f, setF] = useState(EMPTY); const [edit, setEdit] = useState(null); const [err, setErr] = useState('');
  const load = () => admin.cats().then(setList).catch(() => setErr('ஏற்ற முடியவில்லை'));
  useEffect(() => { load(); }, []);
  const can = me.role !== 'writer';
  const set = (k) => (e) => setF({ ...f, [k]: k === 'sort' ? Number(e.target.value) : e.target.value });
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try { await admin.saveCat(edit, f); setF(EMPTY); setEdit(null); load(); }
    catch (x) { setErr((x.details || [x.code]).join(' · ')); }
  };
  const del = async (c) => { if (!window.confirm(`“${c.name_ta}” நீக்கவா?`)) return; try { await admin.delCat(c.id); load(); } catch (x) { setErr((x.details || [x.code]).join(' · ')); } };
  const toggle = async (c) => { try { await admin.saveCat(c.id, { ...c, show_in_menu: !c.show_in_menu }); load(); } catch { setErr('மாற்ற முடியவில்லை'); } };
  return (<>
    <div className="hd"><h1>பிரிவுகள்</h1></div>{err && <p className="err">{err}</p>}
    <div className="cols">
      <div className="pnl"><div className="scroll"><table className="stack"><thead><tr><th>வரிசை</th><th>பெயர்</th><th>URL</th><th>மெனுவில்</th><th>செயல்</th></tr></thead><tbody>
        {list.map((c) => <tr key={c.id}><td>{c.sort}</td><td><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: c.color, marginInlineEnd: 6 }} /><b>{c.name_ta}</b></td><td>/c/{c.slug}</td>
          <td><button className={`tg ${c.show_in_menu ? '' : 'off'}`} role="switch" aria-checked={c.show_in_menu} onClick={() => can && toggle(c)} style={{ border: 0 }} aria-label="மெனுவில் காட்டு" /></td>
          <td>{can && <div className="act"><button onClick={() => { setEdit(c.id); setF({ ...c }); }}>திருத்து</button>{me.role === 'admin' && <button onClick={() => del(c)}>நீக்கு</button>}</div>}</td></tr>)}
      </tbody></table></div></div>
      {can && <form className="pnl" style={{ display: 'grid', gap: 12 }} onSubmit={save}><h2>{edit ? 'பிரிவைத் திருத்து' : 'புதிய பிரிவு'}</h2>
        <label>தமிழ்ப் பெயர்<input value={f.name_ta} onChange={set('name_ta')} required maxLength={60} /></label>
        <label>URL பெயர் (ஆங்கிலம்)<input value={f.slug} onChange={set('slug')} required pattern="[a-z0-9\-]{2,40}" placeholder="environment" /></label>
        <label>நிறம்<input type="color" value={f.color} onChange={set('color')} style={{ height: 44, padding: 4 }} /></label>
        <label>வரிசை எண்<input type="number" min="0" max="999" value={f.sort} onChange={set('sort')} /></label>
        <label>விளக்கம் (SEO)<textarea rows={3} value={f.description} onChange={set('description')} maxLength={300} /></label>
        <button className="btn">{edit ? 'சேமி' : 'பிரிவைச் சேர்'}</button>{edit && <button type="button" className="ghost" onClick={() => { setEdit(null); setF(EMPTY); }}>ரத்து</button>}
        <p className="sample">அரசியல் பிரிவுகள் இந்தத் தளத்தில் அனுமதிக்கப்படாது.</p></form>}
    </div></>);
}
