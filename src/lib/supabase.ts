import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Public Supabase client credentials (env overrides supported; safe publishable fallback ensures
// cloud sync works out-of-the-box on Hostinger, Netlify, Vercel, and local preview builds)
const DEFAULT_SUPABASE_URL = 'https://nixtjscomtclpiiqhpnp.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_walFQPsBT-hvSyU0kMD30w_vVPeTXPt';

const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
  DEFAULT_SUPABASE_URL;

const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  DEFAULT_SUPABASE_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl.startsWith('http') && supabaseAnonKey.length > 10
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 5,
        },
      },
    })
  : null;
