import { existsSync } from "node:fs";
import type { ExpoConfig } from "expo/config";
// Plain JSON import: the Expo config loader does not compile workspace TypeScript.
import tokens from "../../design/tokens.json";

const config: ExpoConfig = {
  name: "NFE Schedule",
  slug: "nfe-schedule",
  scheme: "nfeschedule",
  version: "0.1.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  backgroundColor: tokens.color.dark.bg,
  // Over-the-air updates (UPD-1): an update only reaches builds with the same
  // native code; the channel comes from the eas.json build profile.
  runtimeVersion: { policy: "fingerprint" },
  updates: {
    url: "https://u.expo.dev/604a8cd8-ba14-43c5-9516-624aa13b1673",
    checkAutomatically: "ON_LOAD",
    fallbackToCacheTimeout: 0,
  },
  // Final application ID (UPD-3); must never change — see docs/APP_UPDATES.md §3.
  android: {
    package: "com.diu.nfeschedule",
    // Firebase file for push (FCM). EAS builds get it from the file variable
    // GOOGLE_SERVICES_JSON; a local copy in apps/mobile is used if present.
    googleServicesFile:
      process.env.GOOGLE_SERVICES_JSON ??
      (existsSync("./google-services.json") ? "./google-services.json" : undefined),
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: tokens.brand.ink,
    },
  },
  ios: { bundleIdentifier: "com.diu.nfeschedule" },
  plugins: [
    "expo-router",
    "expo-status-bar",
    "expo-font",
    "expo-secure-store",
    "expo-system-ui",
    // Local database and background sync (offline-sync, SYNC-1 / SYNC-2).
    "expo-sqlite",
    "expo-task-manager",
    "expo-background-task",
    // Push notifications (push-notifications, NT-2): the NFE mark as the
    // notification icon, in the brand colour.
    [
      "expo-notifications",
      { icon: "./assets/notification-icon.png", color: tokens.brand.leaf },
    ] as [string, Record<string, string>],
    // Over-the-air updates (app-updates, UPD-1).
    "expo-updates",
    // Calendar export (.ics) through the share sheet (reminders-calendar, ME-4).
    "expo-sharing",
    // Phone CPUs only (no emulator x86 libraries) and R8: a much smaller APK.
    "./plugins/with-small-android-build",
    // Error tracking (pilot-readiness): the plugin uploads source maps during
    // EAS builds, so it is added only when the Sentry EAS variables are set;
    // without them errors are still reported (minified stack traces).
    ...(process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT
      ? [
          [
            "@sentry/react-native",
            { organization: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT },
          ] as [string, Record<string, string>],
        ]
      : []),
    [
      "expo-splash-screen",
      {
        image: "./assets/splash-icon.png",
        imageWidth: 120,
        backgroundColor: tokens.brand.ink,
      },
    ],
  ],
  extra: {
    eas: {
      projectId: "604a8cd8-ba14-43c5-9516-624aa13b1673",
    },
  },
};

export default config;
