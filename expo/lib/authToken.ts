import * as SecureStore from 'expo-secure-store';

const AUTH_URL = process.env.EXPO_PUBLIC_RORK_AUTH_URL;
const APP_KEY = process.env.EXPO_PUBLIC_RORK_APP_KEY;

/**
 * Returns a non-expired Rork access token, proactively refreshing it through the
 * auth API when it is expired or about to expire. Supabase RLS resolves the user
 * from this JWT's `sub` claim — a stale token makes every request return zero
 * rows (or 401) SILENTLY, which is why server→local pulls stopped working
 * mid-session. Deduplicates concurrent refreshes behind one in-flight promise.
 */

interface JwtPayload {
  exp?: number;
}

function decodeExp(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))) as JwtPayload;
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

let inFlight: Promise<string | null> | null = null;

async function refreshAndGet(): Promise<string | null> {
  const refreshToken = await SecureStore.getItemAsync('refresh_token');
  if (!refreshToken || !AUTH_URL || !APP_KEY) return null;
  try {
    const response = await fetch(`${AUTH_URL}/oauth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app_key: APP_KEY, refresh_token: refreshToken }),
    });
    if (!response.ok) return null;
    const { access_token } = (await response.json()) as { access_token?: string };
    if (!access_token) return null;
    await SecureStore.setItemAsync('access_token', access_token);
    return access_token;
  } catch {
    return null;
  }
}

export async function getValidAccessToken(): Promise<string | null> {
  const token = await SecureStore.getItemAsync('access_token');
  if (token) {
    const exp = decodeExp(token);
    // Still valid with a 60s safety margin.
    if (exp === null || exp * 1000 > Date.now() + 60_000) return token;
  }
  if (!inFlight) {
    inFlight = refreshAndGet().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}
