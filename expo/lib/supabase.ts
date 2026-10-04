// Must stay before supabase-js: Hermes has no WebCrypto — this polyfills global.crypto.getRandomValues.
import 'react-native-get-random-values';
// supabase auth PKCE also needs crypto.subtle.digest — backed by expo-crypto (Expo Go-safe).
import './crypto-subtle-polyfill';
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { getValidAccessToken } from './authToken';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY');
}

/**
 * Supabase client — uses ONLY the public anon key. Row Level Security scopes
 * every query to the signed-in Rork user through the accessToken callback.
 * The service_role key must NEVER be embedded in app code.
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false },
  // Proactive refresh: a stale token makes every RLS-scoped request return zero
  // rows (or 401) silently, so pulls must always ride on a valid JWT.
  accessToken: () => getValidAccessToken(),
});
