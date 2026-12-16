import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY; // public (anon) key only. Safe to ship to the browser.

// Tokens live in sessionStorage: closing the tab logs the admin out.
// The access token is short-lived (about 1 hour) and is refreshed automatically.
export const supabase = createClient(url || 'http://localhost', key || 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, storage: window.sessionStorage, detectSessionInUrl: false },
});
export const supabaseConfigured = !!(url && key);
