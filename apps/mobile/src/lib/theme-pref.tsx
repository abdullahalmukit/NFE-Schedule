/**
 * Settings → Theme (ME-8): system (default), dark or light, kept on this
 * device. The root layout passes it to `UiProvider`.
 */
import * as SecureStore from "expo-secure-store";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ThemePreference } from "@nfe/ui";

const KEY = "nfe.theme";
const PREFS: readonly ThemePreference[] = ["system", "dark", "light"];

interface ThemePrefValue {
  /** False until the saved choice is read. */
  loaded: boolean;
  preference: ThemePreference;
  setPreference(p: ThemePreference): void;
}

const ThemePrefContext = createContext<ThemePrefValue>({
  loaded: true,
  preference: "system",
  setPreference: () => {},
});

export function ThemePrefProvider({ children }: { children: ReactNode }) {
  const [preference, setPref] = useState<ThemePreference>("system");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void SecureStore.getItemAsync(KEY)
      .then((v) => {
        if (v && (PREFS as readonly string[]).includes(v)) setPref(v as ThemePreference);
      })
      .finally(() => setLoaded(true));
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    void SecureStore.setItemAsync(KEY, p);
  }, []);

  const value = useMemo(
    () => ({ loaded, preference, setPreference }),
    [loaded, preference, setPreference],
  );
  return <ThemePrefContext.Provider value={value}>{children}</ThemePrefContext.Provider>;
}

export function useThemePref(): ThemePrefValue {
  return useContext(ThemePrefContext);
}
