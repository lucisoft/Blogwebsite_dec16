import { useEffect, useState } from 'react';
import { admin } from '../api.js';

const ROLES = [['admin', 'நிர்வாகி (admin)'], ['editor', 'ஆசிரியர் (editor)'], ['writer', 'எழுத்தாளர் (writer)']];
const EMPTY = { email: '', password: '', display_name: '', role: 'writer' };

export default function Users({ me }) {
  const [list, setList] = useState([]); const [f, setF] = useState(EMPTY); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const load = () => admin.users().then(setList).catch(() => setErr('ஏற்ற முடியவில்லை'));
  useEffect(() => { load(); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const fail = (x) => setErr((x.details || [x.code]).join(' · '));
  const add = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try { await admin.addUser(f); setF(EMPTY); setMsg('பயனர் சேர்க்கப்பட்டார்'); load(); } catch (x) { fail(x); }
  };
  const role = async (u, r) => { setErr(''); try { await admin.saveUser(u.id, { role: r }); load(); } catch (x) { fail(x); } };
  const del = async (u) => {
    if (!window.confirm(`${u.email} கணக்கை நீக்கவா?`)) return;
    setErr(''); try { await admin.delUser(u.id); load(); } catch (x) { fail(x); }
  };
  return (<>
    <div className="hd"><h1>பயனர்கள் மற்றும் பாத்திரங்கள்</h1></div>
    {err && <p className="err">{err}</p>}{msg && <p className="ok" style={{ display: 'block' }}>{msg}</p>}
    <div className="cols">
      <div className="pnl"><div className="scroll"><table className="stack"><thead><tr><th>பெயர்</th><th>மின்னஞ்சல்</th><th>பாத்திரம்</th><th>கடைசி உள்நுழைவு</th><th>செயல்</th></tr></thead><tbody>
        {list.map((u) => <tr key={u.id}><td><b>{u.display_name || '—'}</b>{u.id === me.id && ' (நீங்கள்)'}</td><td>{u.email}</td>
          <td><select value={u.role} disabled={u.id === me.id} onChange={(e) => role(u, e.target.value)}>{ROLES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></td>
          <td>{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString('ta-IN') : '—'}</td>
          <td>{u.id !== me.id && <div className="act"><button onClick={() => del(u)}>நீக்கு</button></div>}</td></tr>)}
      </tbody></table></div></div>
      <form className="pnl" style={{ display: 'grid', gap: 12 }} onSubmit={add} autoComplete="off"><h2>புதிய பயனர்</h2>
        <label>பெயர்<input value={f.display_name} onChange={set('display_name')} maxLength={60} /></label>
        <label>மின்னஞ்சல்<input type="email" value={f.email} onChange={set('email')} required /></label>
        <label>தற்காலிக கடவுச்சொல் (குறைந்தது 12 எழுத்து)<input type="password" value={f.password} onChange={set('password')} required minLength={12} maxLength={72} autoComplete="new-password" /></label>
        <label>பாத்திரம்<select value={f.role} onChange={set('role')}>{ROLES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <button className="btn">பயனரைச் சேர்</button>
        <p className="sample">எழுத்தாளர்: தன் வரைவுகளை மட்டும் எழுதலாம். ஆசிரியர்: வெளியிடலாம், பிரிவுகளை மாற்றலாம். நிர்வாகி: எல்லாமும்.</p></form>
    </div></>);
}
