/**
 * Push on this phone (NT-2): permission, the Expo push token, the Android
 * channel, and registering the token with Supabase (`register_push_token`).
 * Needs a development or release build; Expo Go and emulators without Google
 * Play services get no token, and the app works the same without push.
 */
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { PUSH_CHANNEL_ID, t, type Locale } from "@nfe/core";
import { supabase } from "../lib/supabase";

const TOKEN_KEY = "nfe.pushToken";

/** Pushes that arrive while the app is open still show as a banner. */
export function configureForegroundPushes(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Asks for permission (once; Android 13+ and iOS show the system dialog) and saves the token. */
export async function registerDevice(locale: Locale): Promise<string | null> {
  if (!Device.isDevice) return null;
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
        name: t(locale, "notif.channel"),
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== "granted") return null;

    const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)
      ?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await supabase.rpc("register_push_token", {
      p_token: token,
      p_kind: "expo",
      p_platform: Platform.OS,
      p_app_version: Constants.expoConfig?.version ?? undefined,
    });
    if (error) return null;
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    return token;
  } catch {
    // No Google Play services, no network, or no native module: no push on this phone.
    return null;
  }
}

/** Sign-out: this phone stops getting the account's pushes. Call while still signed in. */
export async function unregisterDevice(): Promise<void> {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) return;
    await supabase.rpc("unregister_push_token", { p_token: token });
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // offline: the token moves to whoever signs in next on this phone
  }
}
