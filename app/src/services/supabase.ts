/**
 * supabase.ts — Supabase client singleton
 * =========================================
 * Replace SUPABASE_URL and SUPABASE_ANON_KEY with your project values
 * from: Supabase Dashboard → Settings → API
 *
 * The react-native-url-polyfill is required for Supabase to work in
 * React Native (it polyfills the URL global that Node.js has natively).
 */

import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Replace these two values with your Supabase project credentials ──────────
const SUPABASE_URL  = 'https://uxecndlosxcqiotmdxgd.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_jUcdzogd_nvalAsdGEkP6A_wwYrz9ec';
// ─────────────────────────────────────────────────────────────────────────────

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage:          AsyncStorage,
    autoRefreshToken: true,
    persistSession:   true,
    detectSessionInUrl: false,
  },
});

export type { User, Session } from '@supabase/supabase-js';
