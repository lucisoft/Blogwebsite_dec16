import { createClient } from '@supabase/supabase-js';
import { cfg } from './config.js';

// Service-role client: bypasses row level security. Server only. Never sent to the browser.
export const sb = createClient(cfg.supabaseUrl, cfg.serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
