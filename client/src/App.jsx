import { lazy, Suspense } from 'react';
import { Route, Routes, Navigate } from 'react-router-dom';
import { SiteProvider } from './site.jsx';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Category from './pages/Category.jsx';
import Article from './pages/Article.jsx';
import { Static, Contact } from './pages/Static.jsx';

const Admin = lazy(() => import('./admin/AdminApp.jsx')); // admin code is not downloaded by normal visitors

export default function App() {
  return (
    <SiteProvider>
      <Routes>
        <Route path="/admin/*" element={<Suspense fallback={<p style={{ padding: 20 }}>ஏற்றுகிறது…</p>}><Admin /></Suspense>} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="c/:slug" element={<Category />} />
          <Route path="search" element={<Category search />} />
          <Route path="a/:slug" element={<Article />} />
          <Route path="about" element={<Static page="about" />} />
          <Route path="contact" element={<Contact />} />
          <Route path="privacy" element={<Static page="privacy" />} />
          <Route path="terms" element={<Static page="terms" />} />
          <Route path="disclaimer" element={<Static page="disclaimer" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </SiteProvider>
  );
}
