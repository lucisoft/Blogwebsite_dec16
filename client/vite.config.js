import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the React site (5173) forwards API and SEO files to the Node server (4000).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/sitemap.xml': 'http://localhost:4000',
      '/robots.txt': 'http://localhost:4000',
      '/ads.txt': 'http://localhost:4000',
    },
  },
});
