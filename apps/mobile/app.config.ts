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
    // Push notifications (push-notifications, NT-2).
    "expo-notifications",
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
