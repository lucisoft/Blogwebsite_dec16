import { useCallback, useEffect, useState } from 'react';
import { NavLink, Route, Routes, Navigate, useNavigate } from 'react-router-dom';
import { supabase, supabaseConfigured } from '../supabase.js';
import { admin } from '../api.js';
import { useIdle } from './useIdle.js';
import Login from './Login.jsx';
import Dashboard from './Dashboard.jsx';
import Posts from './Posts.jsx';
import Editor from './Editor.jsx';
import Categories from './Categories.jsx';
import Ads from './Ads.jsx';
import Settings from './Settings.jsx';
import Users from './Users.jsx';

function Shell({ me, idleMinutes, onLogout }) {
  const { left, stay } = useIdle(idleMinutes, useCallback(() => onLogout('idle'), [onLogout]));
  const isAdmin = me.role === 'admin';
  return (
    <div className="adm-wrap"><div className="admin">
      <div className="nav">
        <b>நுட்பம் Admin</b>
        <NavLink to="/admin" end>டாஷ்போர்டு</NavLink>
        <NavLink to="/admin/posts">கட்டுரைகள்</NavLink>
        <NavLink to="/admin/new">புதிய கட்டுரை</NavLink>
        <NavLink to="/admin/categories">பிரிவுகள்</NavLink>
        {isAdmin && <NavLink to="/admin/ads">விளம்பர இடங்கள்</NavLink>}
        {isAdmin && <NavLink to="/admin/users">பயனர்கள்</NavLink>}
        {isAdmin && <NavLink to="/admin/settings">அமைப்புகள்</NavLink>}
        <span className="sp" />
        <a href="/" target="_blank" rel="noreferrer">← தளத்தைப் பார்</a>
        <a href="#out" onClick={(e) => { e.preventDefault(); onLogout(''); }}>வெளியேறு ({me.role})</a>
      </div>
      <div className="mainp">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="posts" element={<Posts me={me} />} />
          <Route path="new" element={<Editor me={me} />} />
          <Route path="edit/:id" element={<Editor me={me} />} />
          <Route path="categories" element={<Categories me={me} />} />
          <Route path="ads" element={isAdmin ? <Ads /> : <Navigate to="/admin" />} />
          <Route path="users" element={isAdmin ? <Users me={me} /> : <Navigate to="/admin" />} />
          <Route path="settings" element={isAdmin ? <Settings /> : <Navigate to="/admin" />} />
          <Route path="*" element={<Navigate to="/admin" />} />
        </Routes>
      </div>
      {left !== null && (
        <div className="modal" role="alertdialog" aria-label="தானியங்கி வெளியேற்றம்"><div>
          <h2>இன்னும் இருக்கிறீர்களா?</h2>
          <p>செயல்பாடு இல்லாததால் <b>{left}</b> வினாடிகளில் தானாக வெளியேற்றப்படுவீர்கள்.</p>
          <div className="btns"><button className="btn" onClick={stay}>உள்நுழைந்தே இருக்கிறேன்</button><button className="ghost" onClick={() => onLogout('')}>இப்போதே வெளியேறு</button></div>
        </div></div>
      )}
    </div></div>
  );
}

export default function AdminApp() {
  const nav = useNavigate();
  const [state, setState] = useState({ status: 'loading' }); // loading | out | in
  const [note, setNote] = useState('');

  const check = useCallback(async () => {
    if (!supabaseConfigured) { setState({ status: 'out' }); setNote('config'); return; }
    const { data } = await supabase.auth.getSession();
    if (!data.session) { setState({ status: 'out' }); return; }
    try { const r = await admin.me(); setState({ status: 'in', me: r.user, idleMinutes: r.idleMinutes }); }
    catch (e) { setState({ status: 'out' }); if (e.code === 'idle_timeout') setNote('idle'); }
  }, []);
  useEffect(() => { check(); }, [check]);

  const logout = useCallback(async (why) => {
    await admin.end(); await supabase.auth.signOut();
    setNote(why === 'idle' ? 'idle' : ''); setState({ status: 'out' }); nav('/admin');
  }, [nav]);

  if (state.status === 'loading') return <p style={{ padding: 20 }}>ஏற்றுகிறது…</p>;
  if (state.status === 'out') return <Login note={note} onDone={check} />;
  return <Shell me={state.me} idleMinutes={state.idleMinutes} onLogout={logout} />;
}
