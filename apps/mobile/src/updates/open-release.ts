import { Alert, Linking } from "react-native";
import { t, type Locale, type ReleaseRow } from "@nfe/core";
import { releaseUrl } from "./releases";

/** Download / Update: the store page, or the APK in the browser (pilot). */
export function openRelease(release: ReleaseRow, locale: Locale): void {
  const url = releaseUrl(release);
  if (!url) {
    Alert.alert(t(locale, "upd.update"), t(locale, "upd.noLink"));
    return;
  }
  Linking.openURL(url).catch(() =>
    Alert.alert(t(locale, "upd.update"), t(locale, "upd.linkFailed")),
  );
}
