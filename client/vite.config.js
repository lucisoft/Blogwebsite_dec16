import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const API = 'http://localhost:4000';

// Development only. On the live server, Node (server/src/render.js) puts each page's own title,
// description, canonical link and share tags into the first HTML. This plugin asks the local
// Node server to do the same for the dev preview, so link previews and `curl` look the same in
// both. If the Node server is not running, the page is served unchanged.
const pageTags = () => ({
  name: 'page-tags',
  apply: 'serve',
  transformIndexHtml: {
    order: 'post',
    async handler(html, ctx) {
      try {
        const path = (ctx.originalUrl || ctx.path || '/').split('?')[0];
        const res = await fetch(`${API}/__dev/render?path=${encodeURIComponent(path)}`, {
          method: 'POST', headers: { 'Content-Type': 'text/html' }, body: html, signal: AbortSignal.timeout(8000),
        });
        return res.ok ? await res.text() : html;
      } catch { return html; }
    },
  },
});

// In development the React site (5173) forwards API and SEO files to the Node server (4000).
export default defineConfig({
  plugins: [react(), pageTags()],
  server: {
    port: 5173,
    proxy: {
      '/api': API,
      '/sitemap.xml': API,
      '/robots.txt': API,
      '/ads.txt': API,
      '/ga.js': API,
    },
  },
});
