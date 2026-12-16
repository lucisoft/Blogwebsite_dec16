import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { admin } from '../api.js';

const EMPTY = { title: '', summary: '', slug: '', category_id: '', kind: 'explain', status: 'draft', tags: '', cover_url: '', cover_alt: '', published_at: '' };
const toLocal = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
const okImage = (f) => f && /^image\/(jpeg|png|webp)$/.test(f.type) && f.size <= 2 * 1024 * 1024;

export default function Editor({ me }) {
  const { id } = useParams(); const nav = useNavigate();
  const [f, setF] = useState(EMPTY); const [cats, setCats] = useState([]); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [view, setView] = useState('d'); const [html, setHtml] = useState(''); const [busy, setBusy] = useState(false);
  const ed = useRef(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    admin.cats().then((c) => { setCats(c); setF((x) => (x.category_id ? x : { ...x, category_id: c[0]?.id || '' })); });
    if (id) admin.post(id).then((p) => { setF({ ...EMPTY, ...p, tags: (p.tags || []).join(', '), cover_url: p.cover_url || '', published_at: toLocal(p.published_at) }); ed.current.innerHTML = p.body; setHtml(p.body); }).catch(() => setErr('கட்டுரையை ஏற்ற முடியவில்லை'));
  }, [id]);

  const sync = () => setHtml(ed.current.innerHTML);
  const cmd = (c, v) => { ed.current.focus(); document.execCommand(c, false, v); sync(); };
  const link = () => { const u = window.prompt('https:// இணைப்பு'); if (u && /^https?:\/\//.test(u)) cmd('createLink', u); };

  const up = async (file, intoBody) => {
    setErr('');
    if (!okImage(file)) return setErr('JPG, PNG அல்லது WebP மட்டும், 2 MB வரை.');
    try { const { url } = await admin.upload(file); if (intoBody) cmd('insertImage', url); else setF((x) => ({ ...x, cover_url: url })); }
    catch (e) { setErr(e.code === 'only_jpg_png_webp' ? 'இது உண்மையான படம் அல்ல.' : 'பதிவேற்ற முடியவில்லை.'); }
  };

  const save = async (status) => {
    setBusy(true); setErr(''); setMsg('');
    const body = {
      title: f.title, summary: f.summary, body: ed.current.innerHTML, category_id: f.category_id, kind: f.kind,
      status: me.role === 'writer' ? 'draft' : status || f.status,
      tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
      cover_url: f.cover_url || null, cover_alt: f.cover_alt,
      published_at: f.published_at ? new Date(f.published_at).toISOString() : null,
      ...(f.slug ? { slug: f.slug } : {}),
    };
    try { const r = await admin.savePost(id, body); setMsg('சேமிக்கப்பட்டது'); if (!id) nav(`/admin/edit/${r.id}`, { replace: true }); }
    catch (e) { setErr((e.details || [e.code || 'சேமிக்க முடியவில்லை']).join(' · ')); }
    setBusy(false);
  };

  const cat = cats.find((c) => c.id === f.category_id);
  return (<>
    <div className="hd"><h1>{id ? 'கட்டுரையைத் திருத்து' : 'புதிய கட்டுரை'}</h1>
      <div className="btns"><button className="ghost" disabled={busy} onClick={() => save('draft')}>வரைவாகச் சேமி</button>
        {me.role !== 'writer' && <button className="btn" disabled={busy} onClick={() => save('published')}>வெளியிடு</button>}</div></div>
    {err && <p className="err">{err}</p>}{msg && <p className="ok" style={{ display: 'block' }}>{msg}</p>}
    <div className="ed">
      <div className="pnl" style={{ display: 'grid', gap: 14 }}>
        <label>தலைப்பு<input className="ttl" value={f.title} onChange={set('title')} maxLength={200} /></label>
        <label>சுருக்கம்<textarea rows={2} value={f.summary} onChange={set('summary')} maxLength={400} /></label>
        <div><div className="tb" role="toolbar" aria-label="வடிவமைப்பு">
          <button type="button" onClick={() => cmd('bold')}>B</button><button type="button" onClick={() => cmd('italic')}><i>I</i></button>
          <button type="button" onClick={() => cmd('formatBlock', 'h2')}>H2</button><button type="button" onClick={() => cmd('formatBlock', 'h3')}>H3</button>
          <button type="button" onClick={() => cmd('formatBlock', 'blockquote')}>“ ”</button><button type="button" onClick={() => cmd('insertUnorderedList')}>• —</button>
          <button type="button" onClick={() => cmd('formatBlock', 'p')}>P</button><button type="button" onClick={link}>இணைப்பு</button>
          <label className="tbi">படம் சேர்<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { up(e.target.files[0], true); e.target.value = ''; }} /></label></div>
          <div className="body-ed" ref={ed} contentEditable suppressContentEditableWarning onInput={sync} role="textbox" aria-multiline="true" aria-label="கட்டுரை உள்ளடக்கம்" /></div>
      </div>
      <div style={{ display: 'grid', gap: 16 }}>
        <div className="pnl" style={{ display: 'grid', gap: 10 }}><h2>வெளியீடு</h2>
          <label>பிரிவு<select value={f.category_id} onChange={set('category_id')}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name_ta}</option>)}</select></label>
          <label>வகை<select value={f.kind} onChange={set('kind')}><option value="explain">விளக்கம்</option><option value="guide">வழிகாட்டி</option><option value="review">விமர்சனம்</option></select></label>
          {me.role !== 'writer' && <label>நிலை<select value={f.status} onChange={set('status')}><option value="draft">வரைவு</option><option value="published">வெளியிடு</option><option value="scheduled">திட்டமிடு</option></select></label>}
          {me.role !== 'writer' && <label>வெளியீட்டு நேரம்<input type="datetime-local" value={f.published_at} onChange={set('published_at')} /></label>}
          <label>குறிச்சொற்கள் (கமாவால் பிரிக்கவும்)<input value={f.tags} onChange={set('tags')} /></label>
          <label>URL பெயர் (ஆங்கிலம், விருப்பம்)<input value={f.slug} onChange={set('slug')} placeholder="moon-south-pole" pattern="[a-z0-9\-]{3,80}" /></label></div>
        <div className="pnl"><h2>முகப்புப் படம்</h2>
          <div className="drop">{f.cover_url ? <img src={f.cover_url} alt={f.cover_alt} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div className="ph-cover" style={{ background: '#999' }}>படம் இல்லை</div>}</div>
          <label className="ghost upl">படம் பதிவேற்று (JPG, PNG, WebP · 2 MB வரை)<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { up(e.target.files[0], false); e.target.value = ''; }} /></label>
          <label style={{ marginTop: 8 }}>படத்தின் விளக்கம் (alt)<input value={f.cover_alt} onChange={set('cover_alt')} maxLength={200} /></label></div>
      </div>
    </div>
    <div className="pnl"><div className="hd"><h2>நேரலை முன்னோட்டம்</h2>
      <div className="tabs"><button className={view === 'd' ? 'on' : ''} onClick={() => setView('d')}>கணினி</button><button className={view === 'm' ? 'on' : ''} onClick={() => setView('m')}>மொபைல்</button></div></div>
      <div className="pvw"><div className={`pvf ${view === 'm' ? 'mob' : ''}`}><div className="pvb">
        <span className="cat">{cat?.name_ta}</span><h1>{f.title}</h1>
        {f.cover_url && <div className="pvi"><img src={f.cover_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>}
        <p><b>{f.summary}</b></p>
        <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />
      </div></div></div></div>
  </>);
}
