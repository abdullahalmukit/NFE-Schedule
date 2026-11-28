import "react-native-url-polyfill/auto";
import { createClient, type Session } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { AppState } from "react-native";
import { chunkedStorage, supabaseProjectUrl, type Database } from "@nfe/core";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !anonKey) {
  throw new Error(
    "Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY (apps/mobile/.env)",
  );
}

/**
 * Supabase client for the phone (anon key + the user's session). The session is
 * kept in the device keychain / keystore via expo-secure-store, split into
 * chunks because a session is larger than one secure-store value should be.
 */
const projectUrl = supabaseProjectUrl(url);
const authStorage = chunkedStorage(SecureStore);
/** Same key supabase-js picks by default; named here so the app can read it offline. */
const storageKey = `sb-${new URL(projectUrl).hostname.split(".")[0]}-auth-token`;

export const supabase = createClient<Database>(projectUrl, anonKey, {
  auth: {
    storage: authStorage,
    storageKey,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh tokens only while the app is in the foreground.
AppState.addEventListener("change", (state) => {
  if (state === "active") void supabase.auth.startAutoRefresh();
  else void supabase.auth.stopAutoRefresh();
});

/**
 * The saved session straight from the device store, without the network.
 * `supabase.auth.getSession()` first refreshes an expired access token and,
 * offline, retries for up to 30 s and then reports no session even though the
 * session is still saved; the app must open offline (SYNC-1), so start-up and
 * "no session" events use this instead. The client keeps the saved session on
 * network errors and removes it only on a real sign-out.
 */
export async function readSavedSession(): Promise<Session | null> {
  try {
    const raw = await authStorage.getItem(storageKey);
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<Session> | null;
    return s?.access_token && s.refresh_token && s.user?.id ? (s as Session) : null;
  } catch {
    return null;
  }
}
