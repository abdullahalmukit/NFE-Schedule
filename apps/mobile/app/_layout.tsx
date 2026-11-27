import { useEffect, type ReactNode } from "react";
import * as Sentry from "@sentry/react-native";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { errorTrackingOptions } from "@nfe/core";
import { UiProvider, useTheme } from "@nfe/ui/native";
import { AuthProvider, useAuth } from "../src/auth/auth-provider";
import { fontMap } from "../src/fonts";
import { ThemePrefProvider, useThemePref } from "../src/lib/theme-pref";
import { NotificationsProvider } from "../src/notifications/notifications-provider";
// Defines the background sync task at load time (TaskManager needs it before any task runs).
import "../src/sync/background";
import { SyncProvider } from "../src/sync/sync-provider";
import { UpdatesProvider } from "../src/updates/updates-provider";

// Error tracking (pilot-readiness); off without a DSN.
Sentry.init(
  errorTrackingOptions({
    dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
    environment: process.env.EXPO_PUBLIC_RELEASE_CHANNEL,
  }),
);

void SplashScreen.preventAutoHideAsync();

/** Keeps the splash screen up until fonts, the theme choice and the session are known. */
function Gate({ fontsDone, children }: { fontsDone: boolean; children: ReactNode }) {
  const { ready, locale } = useAuth();
  const pref = useThemePref();
  const done = fontsDone && ready && pref.loaded;
  useEffect(() => {
    if (done) void SplashScreen.hideAsync();
  }, [done]);
  if (!done) return null;
  return (
    <UiProvider preference={pref.preference} locale={locale}>
      <SyncProvider>
        <NotificationsProvider>
          <UpdatesProvider>{children}</UpdatesProvider>
        </NotificationsProvider>
      </SyncProvider>
    </UiProvider>
  );
}

function Screens() {
  const theme = useTheme();
  return (
    <>
      <StatusBar style={theme.name === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.color.bg } }}
      />
    </>
  );
}

function RootLayout() {
  const [loaded, error] = useFonts(fontMap);
  return (
    <ThemePrefProvider>
      <AuthProvider>
        {/* Fall back to system fonts if a font file fails rather than blocking the app. */}
        <Gate fontsDone={loaded || Boolean(error)}>
          <Screens />
        </Gate>
      </AuthProvider>
    </ThemePrefProvider>
  );
}

export default Sentry.wrap(RootLayout);
