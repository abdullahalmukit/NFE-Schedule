import type { Session } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import {
  AUTH_SIGNUP_DEFAULTS,
  authStage,
  parseAuthSignup,
  resolveLocale,
  type AuthSignupSettings,
  type AuthStage,
  type Locale,
  type ProfileStatus,
} from "@nfe/core";
import { readGuestLocale, saveLocale } from "../lib/locale";
import { unregisterDevice } from "../notifications/device";
import { readSavedSession, supabase } from "../lib/supabase";
import { kvGet, kvSet } from "../sync/db";

const GUEST_KEY = "nfe.guest";
/** Local copy of the profile and the public sign-in settings, so the app opens offline. */
const CACHE_KEY = "auth.cache";
/** With no local profile yet (first open after sign-in or an update), wait this long for the server. */
const FIRST_PROFILE_WAIT_MS = 6_000;
const PROFILE_COLUMNS =
  "id, email, full_name, status, locale, account_type, batch_id, section_id, lab_group_id, faculty_id, awaiting_routine, avatar_url";
/** How often a pending account re-checks its status (AUTH-8) until push arrives. */
const RECHECK_MS = 30_000;

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  status: ProfileStatus;
  locale: string;
  account_type: "student" | "faculty" | "staff";
  batch_id: string | null;
  section_id: string | null;
  lab_group_id: string | null;
  /** Linked teacher record for faculty accounts (posts to sections they teach). */
  faculty_id: string | null;
  /** Signed up before their batch's routine was published (ONB-2). */
  awaiting_routine: boolean;
  /** Photo from the Google account (set at sign-up). */
  avatar_url: string | null;
}

interface AuthContextValue {
  ready: boolean;
  stage: AuthStage;
  locale: Locale;
  signup: AuthSignupSettings;
  session: Session | null;
  profile: Profile | null;
  /** "Browse routines meanwhile" chosen on N-17. */
  browsingWhilePending: boolean;
  setBrowsingWhilePending(value: boolean): void;
  continueAsGuest(): Promise<void>;
  /** Guest taps "Sign in": back to N-1. */
  leaveGuest(): Promise<void>;
  changeLocale(locale: Locale): Promise<void>;
  refreshProfile(): Promise<void>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthCache {
  profile?: Profile | null;
  signup?: unknown;
  adminLocale?: unknown;
}

async function readCache(): Promise<AuthCache> {
  try {
    const raw = await kvGet(CACHE_KEY);
    return raw ? (JSON.parse(raw) as AuthCache) : {};
  } catch {
    return {};
  }
}

async function writeCache(patch: AuthCache): Promise<void> {
  try {
    await kvSet(CACHE_KEY, JSON.stringify({ ...(await readCache()), ...patch }));
  } catch {
    // the cache only speeds up the next start
  }
}

/** The profile row the last sync stored (kv `me`), for phones that have no auth cache yet. */
async function readSyncedProfile(userId: string): Promise<Profile | null> {
  try {
    const raw = await kvGet("me");
    const me = raw ? (JSON.parse(raw) as Profile | null) : null;
    return me?.id === userId && me.status ? me : null;
  } catch {
    return null;
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | undefined> {
  return Promise.race([p, new Promise<undefined>((r) => setTimeout(() => r(undefined), ms))]);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [guest, setGuest] = useState(false);
  const [guestLocale, setGuestLocale] = useState<Locale | null>(null);
  const [adminLocale, setAdminLocale] = useState<unknown>(undefined);
  const [signup, setSignup] = useState<AuthSignupSettings>(AUTH_SIGNUP_DEFAULTS);
  const [browsingWhilePending, setBrowsingWhilePending] = useState(false);

  /** Whose profile is loaded or loading; token refreshes do not reload it. */
  const profileOwner = useRef<string | null>(null);

  /**
   * Fetches the profile and keeps a local copy. A network failure keeps what
   * the phone already has, so an offline start never looks like a new account.
   */
  const loadProfile = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      profileOwner.current = null;
      setProfile(null);
      return;
    }
    profileOwner.current = userId;
    const { data, error } = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", userId)
      .maybeSingle()
      .then(
        (r) => r,
        (e: unknown) => ({ data: null, error: e }),
      );
    if (error || !data || profileOwner.current !== userId) return;
    setProfile(data);
    void writeCache({ profile: data });
  }, []);

  const loadSettings = useCallback(async () => {
    const { data } = await supabase
      .from("app_settings")
      .select("key, value")
      .in("key", ["auth.signup", "i18n.default_locale"])
      .then(
        (r) => r,
        () => ({ data: null }),
      );
    if (!data) return; // offline: keep the saved or default values
    const signupRaw = data.find((s) => s.key === "auth.signup")?.value;
    const localeRaw = data.find((s) => s.key === "i18n.default_locale")?.value;
    setSignup(parseAuthSignup(signupRaw));
    setAdminLocale(localeRaw);
    void writeCache({ signup: signupRaw ?? null, adminLocale: localeRaw ?? null });
  }, []);

  // Start-up from the phone only (session, profile, settings), then refresh
  // from the server in the background. No network wait unless this phone has
  // never seen the profile.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const [guestFlag, savedLocale, saved, cache] = await Promise.all([
        SecureStore.getItemAsync(GUEST_KEY),
        readGuestLocale(),
        readSavedSession(),
        readCache(),
      ]);
      if (!alive) return;
      setGuest(guestFlag === "1");
      setGuestLocale(savedLocale);
      if (cache.signup !== undefined) setSignup(parseAuthSignup(cache.signup));
      if (cache.adminLocale !== undefined) setAdminLocale(cache.adminLocale);
      setSession(saved);
      const userId = saved?.user.id;
      let local = cache.profile?.id === userId ? cache.profile : null;
      if (userId && !local) local = await readSyncedProfile(userId);
      if (!alive) return;
      if (local) {
        profileOwner.current = userId ?? null;
        setProfile(local);
        void loadProfile(userId);
      } else if (userId) {
        await withTimeout(loadProfile(userId), FIRST_PROFILE_WAIT_MS);
      }
      if (alive) setReady(true);
      void loadSettings();
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      // Deferred: calling Supabase inside this callback can deadlock the auth lock.
      setTimeout(() => {
        if (!alive) return;
        if (next) {
          setSession(next);
          if (profileOwner.current !== next.user.id) void loadProfile(next.user.id);
          return;
        }
        if (event === "SIGNED_OUT") {
          setSession(null);
          void loadProfile(undefined);
          void writeCache({ profile: null });
          return;
        }
        // "No session" for another reason (an expired token that could not be
        // refreshed offline): the client keeps the saved session in that case.
        void readSavedSession().then((s) => {
          if (!alive) return;
          setSession(s);
          if (!s) void loadProfile(undefined);
        });
      }, 0);
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile, loadSettings]);

  // Never use another account's local profile while the new one loads.
  const own = profile && session && profile.id === session.user.id ? profile : null;
  const stage = authStage({ signedIn: Boolean(session), status: own?.status, guest });

  // A pending account moves on by itself once approved: re-check on focus and every 30 s.
  useEffect(() => {
    if (stage !== "pending" || !session) return;
    const recheck = () => void loadProfile(session.user.id);
    const id = setInterval(recheck, RECHECK_MS);
    const sub = AppState.addEventListener("change", (s) => s === "active" && recheck());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [stage, session, loadProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      stage,
      locale: resolveLocale({ saved: own?.locale ?? guestLocale, adminDefault: adminLocale }),
      signup,
      session,
      profile: own,
      browsingWhilePending,
      setBrowsingWhilePending,
      async continueAsGuest() {
        await SecureStore.setItemAsync(GUEST_KEY, "1");
        setGuest(true);
      },
      async leaveGuest() {
        await unregisterDevice();
        await SecureStore.deleteItemAsync(GUEST_KEY);
        setGuest(false);
      },
      async changeLocale(next) {
        const where = await saveLocale(next);
        if (where === "profile") {
          setProfile((p) => {
            const updated = p ? { ...p, locale: next } : p;
            if (updated) void writeCache({ profile: updated });
            return updated;
          });
        } else setGuestLocale(next);
      },
      async refreshProfile() {
        await loadProfile(session?.user.id);
      },
      async signOut() {
        await unregisterDevice(); // while the session still owns the token
        await supabase.auth.signOut();
        await SecureStore.deleteItemAsync(GUEST_KEY);
        setGuest(false);
        setBrowsingWhilePending(false);
        try {
          const { GoogleSignin } = await import("@react-native-google-signin/google-signin");
          await GoogleSignin.signOut();
        } catch {
          // not signed in with Google, or running without the native module
        }
      },
    }),
    [
      ready,
      stage,
      own,
      guestLocale,
      adminLocale,
      signup,
      session,
      browsingWhilePending,
      loadProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
