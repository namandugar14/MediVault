import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);

export interface SupabaseAuthUrlParams {
  accessToken: string | null;
  refreshToken: string | null;
  code: string | null;
  type: string | null;
  errorDescription: string | null;
}

function parseParamString(segment: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!segment) return out;
  for (const pair of segment.split('&')) {
    if (!pair) continue;
    const eqIdx = pair.indexOf('=');
    const rawKey = eqIdx >= 0 ? pair.slice(0, eqIdx) : pair;
    const rawVal = eqIdx >= 0 ? pair.slice(eqIdx + 1) : '';
    try {
      const key = decodeURIComponent(rawKey.replace(/\+/g, ' '));
      const val = decodeURIComponent(rawVal.replace(/\+/g, ' '));
      if (key) out[key] = val;
    } catch {
      // Ignore malformed percent-encoding from external links
    }
  }
  return out;
}

export function parseSupabaseAuthUrl(rawUrl: string | null | undefined): SupabaseAuthUrlParams {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return {
      accessToken: null,
      refreshToken: null,
      code: null,
      type: null,
      errorDescription: null,
    };
  }

  const hashIdx = rawUrl.indexOf('#');
  const beforeHash = hashIdx >= 0 ? rawUrl.slice(0, hashIdx) : rawUrl;
  const fragment = hashIdx >= 0 ? rawUrl.slice(hashIdx + 1) : '';

  const queryIdx = beforeHash.indexOf('?');
  const query = queryIdx >= 0 ? beforeHash.slice(queryIdx + 1) : '';

  const merged: Record<string, string> = {
    ...parseParamString(query),
    ...parseParamString(fragment),
  };

  return {
    accessToken: merged.access_token ?? null,
    refreshToken: merged.refresh_token ?? null,
    code: merged.code ?? null,
    type: merged.type ?? null,
    errorDescription: merged.error_description ?? merged.error ?? null,
  };
}

export function hasSupabaseAuthPayload(params: SupabaseAuthUrlParams): boolean {
  return Boolean(
    (params.accessToken && params.refreshToken) || params.code || params.errorDescription
  );
}

// --- Shared in-memory Password Recovery flag so _layout.tsx won't bounce /auth -> /(tabs) ---
type RecoveryListener = (active: boolean) => void;
let passwordRecoveryActive = false;
const recoveryListeners = new Set<RecoveryListener>();

export function isPasswordRecoveryActive(): boolean {
  return passwordRecoveryActive;
}

export function setPasswordRecoveryActive(active: boolean): void {
  if (passwordRecoveryActive === active) return;
  passwordRecoveryActive = active;
  for (const listener of recoveryListeners) {
    listener(active);
  }
}

export function subscribePasswordRecovery(listener: RecoveryListener): () => void {
  recoveryListeners.add(listener);
  return () => {
    recoveryListeners.delete(listener);
  };
}
