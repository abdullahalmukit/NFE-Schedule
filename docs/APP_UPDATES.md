# How updates reach users (UPD-1 … UPD-4)

There are three kinds of change, and each reaches phones a different way.

| Kind of change | Examples | Path | Store review |
|---|---|---|---|
| **Data and settings** | New routine version, notice, course title, room, time slots, feature switched off, tab order, app text, logo | Saved in Supabase → next sync on every phone (seconds after a push; at the latest when the app opens) | No |
| **App code (JavaScript)** | New screen, changed layout, bug fix, new admin-controlled feature | EAS Update (over the air) | No |
| **Native code** | New permission, new native library, Expo SDK upgrade, app icon / splash change | New binary: APK (pilot) or Play Store / App Store | Stores only |

The app is built so most changes are the first kind (see `ADMIN_CUSTOMIZATION.md`), and most of the rest are the second.

## 1. Over-the-air updates (EAS Update)

> **OTA is built into the APK.** `expo-updates`, the update URL and the channel are fixed when the APK is built and cannot be added to an installed app. An APK built without them never receives OTA updates, and its users must install a new APK by hand. So the first pilot APK must be built from the `preview` profile only after `app-updates` is done.

`apps/mobile/app.config.ts`:

```ts
runtimeVersion: { policy: "fingerprint" },   // OTA only reaches builds with the same native code
updates: { url: "https://u.expo.dev/<project-id>", checkAutomatically: "ON_LOAD", fallbackToCacheTimeout: 0 },
```

`apps/mobile/eas.json` build profiles and channels:

| Profile | Output | Channel | Used for |
|---|---|---|---|
| `development` | dev client | `development` | local work |
| `preview` | APK (`android.buildType: "apk"`) | `preview` | pilot APKs up to 0.1.0 (versionCode ≤ 7) |
| `production-apk` | APK; extends `production`, only `buildType` differs | `production` | direct APK download from 1.0.0 (§2a) |
| `production` | AAB (`app-bundle`), iOS IPA | `production` | Play Store / App Store (later) |

`production` and `production-apk` both use the EAS environment `production` and set `EXPO_PUBLIC_RELEASE_CHANNEL=production` (Sentry environment tag only). All profiles use the same remote signing credentials (one keystore per application ID), so every APK and the later Play build update each other.

`cli.appVersionSource: "remote"` and `autoIncrement: true` (all three build profiles) keep `versionCode` increasing across all builds. The version code to type in Admin → App releases is the one on the EAS build page.

Shipping a JavaScript change: `eas update --channel production --environment production --message "Fix room chip"` for 1.0.0 and later, and the same with `--channel preview --environment preview` while old pilot APKs are still in use (§2a). Always pass `--environment`: without it the update is bundled with the local `apps/mobile/.env`. On the phone (`src/updates/ota.ts`): at launch `expo-updates` fetches the update in the background; when ready, a small banner "Update ready — Restart" appears; if ignored, it applies on the next cold start. Critical fixes can be marked by setting `app_settings.ota.force_restart_below` (Admin → Settings) so the app restarts immediately after download: once an update has downloaded, a running app version (`version` in `app.config.ts`) below that value restarts at once. Settings → "Check for updates" syncs, checks releases, then looks for an OTA update. Development builds (Metro) never receive OTA updates.

## 2. New binaries and the App releases page

Table `app_releases` (admin page **Admin → App releases**, area `releases`):

- version name and code, platform, channel, notes (English / Bangla), mandatory flag;
- **minimum supported version code**;
- APK file uploaded to the public `app-releases` bucket (pilot) or a store URL (after approval).

The app (`src/updates/releases.ts`, rules in `packages/core/src/updates/releases.ts`) reads the newest release for its platform and channel from local data, at start and again whenever a sync brings a new release. Builds on the EAS channel `production` (the direct APK from 1.0.0 and later store builds) read `production` releases; the old pilot APKs (EAS channel `preview`), development builds and builds without a channel read `preview`. The running build number comes from `expo-application` (`nativeBuildVersion`); an unknown number (0) never blocks.

- running code < newest code → dismissible sheet "Version 1.4 is available" with notes and **Download** (opens the APK link) or **Update** (opens the Play Store page / in-app update); "Later" hides that version until the next day;
- running code < `min_supported_code` → blocking full-screen "Please update to continue", with the same button. Offline users can still open their saved routine from this screen.

Pilot APK installs need the phone's "Install unknown apps" permission for the browser; the download sheet shows a two-line explanation in Bangla and English.

On the admin page, **Mandatory** sets the minimum to the release's own code (every older build is blocked); the minimum of any release can be changed later in its row, and **Remove** sets `deleted_at`. An uploaded APK goes to `app-releases/android/<time>-<file>.apk`. The bucket has no limit of its own, so the project's upload limit applies (50 MB on the Supabase free plan); for a larger APK, paste a download link (for example the EAS build's download URL) instead. When both are given, the link wins.

## 2a. Direct APK on the production channel (1.0.0)

From 1.0.0 students get an APK built with the `production-apk` profile: the same app as the later Play Store build (application ID, signing key, EAS environment, EAS channel `production`), only packaged as an installable APK instead of an AAB.

**Two different things are both called "preview" / "production":**

| | What it is | Where it is set | What it decides |
|---|---|---|---|
| **EAS channel** | baked into the APK at build time (`channel` in `eas.json`) | `eas build --profile …` | which OTA updates (`eas update --channel …`) the phone downloads; also which Admin release channel the app reads (`releaseChannel()` in `packages/core/src/updates/releases.ts`) |
| **Admin release channel** | a column of a row in Admin → App releases | the admin page | which installed builds see that "new version" sheet / blocking screen |

Adding a release in Admin never changes an installed APK's EAS channel; only installing a different APK does. An old pilot APK stays on EAS channel `preview` until the student installs the 1.0.0 APK; from then on that phone is on EAS channel `production` (OTA and releases).

**Build (owner, from `apps/mobile`):** `eas build -p android --profile production-apk`. Before building, check `eas credentials -p android` → profile `production-apk` shows the same keystore (same SHA-1) as the pilot builds; the native fingerprint can be compared with `npx expo-updates fingerprint:generate --platform android` (same hash = OTA updates published from this code reach the build).

**Release steps:**

1. Note the build's version code (EAS build page). Download the APK.
2. Admin → App releases → Add release: Android, channel **Production**, version `1.0.0`, that version code, upload the APK. Prefer the upload to the EAS download link: EAS build links expire. This row is what the 1.0.0 APK compares itself with later.
3. Moving the old pilot users: Admin → App releases → Add release: Android, channel **Preview**, version `1.0.0`, the same version code, and the same APK (upload again, or paste the public link of the file from step 2). Old pilot APKs read only the `preview` channel, so this row is what shows them "Version 1.0.0 is available" → Download. Tick **Mandatory** only if they must move now (it blocks every older pilot build until updated; the saved routine still opens offline).
4. The student installs the APK over the old one (allow "Install unknown apps" for the browser). Same application ID, same signing key and a higher version code: Android treats it as an update, so the sign-in and local data stay. A phone that shows "App not installed" has an APK signed with a different key (for example a development build): it must uninstall first; everything except unsent offline entries comes back from Supabase after sign-in.
5. New students get the same public APK link.

**OTA while both channels exist:** publish each JavaScript fix to both channels until no pilot APK is left (Admin → Users or the release sheet can tell):

```
eas update --channel production --environment production --message "…"
eas update --channel preview --environment preview --message "…"
```

- An update only reaches builds with the same runtime version (native fingerprint). 1.0.0 has the same fingerprint as the last pilot APK (versionCode 7), so both channels can get the same updates; older pilot builds (versionCode ≤ 6) already receive no OTA updates and must install 1.0.0.
- After any native change (new native library, permission, icon, Expo SDK) the preview channel's updates no longer reach the pilot APK: stop publishing to `preview`, make its Admin release mandatory, and ship a new `production-apk` build.
- An update carries the `version` of the code it was published from (1.0.0 also on pilot APKs), which is what `ota.force_restart_below` compares; the release check uses the installed APK's version code, which an update never changes.

## 3. Moving from the pilot APK to Google Play

Both must use the **same application ID** and the **same signing key**, so the Play Store version installs over the APK and keeps local data:

1. The application ID is **final: `com.diu.nfeschedule`** — Android package name and iOS bundle identifier, set in `apps/mobile/app.config.ts`. It must never be changed: a different ID is a different app to Android, the Play Store and the App Store, so users would lose updates and local data. (URL scheme: `nfeschedule`.)
2. Let EAS create and keep the Android keystore (`eas credentials`). Back up the keystore file and passwords outside EAS.
3. When creating the Play Console app, enrol in Play App Signing with **"Use existing app signing key"** and upload the same keystore (export from `eas credentials`). The upload key can be the same key.
4. Build the AAB with `eas build -p android --profile production` (same keystore, same EAS channel `production` as the 1.0.0 APK, so the same OTA updates reach both). The remote version code is shared, so it is always higher than the last APK.
5. Google sign-in on Android checks the signing certificate: with "Use existing app signing key" the SHA-1 stays the same and nothing changes. If Play ever signs with another key, add that SHA-1 (Play Console → App integrity) to the Android OAuth client in Google Cloud before the first Play release.
6. Add a release in Admin → App releases with the Play Store URL on the `production` channel (direct-APK users then get "Update" → Play Store) and, if pilot APKs are still around, on the `preview` channel too.

Play Console still needs, from the owner: store listing, privacy policy URL, Data safety form, content rating, and the first submission (`eas submit -p android --profile production` or upload in the console).

If a Google-generated key is ever chosen instead, APK users must uninstall first; their data comes back on the next sign-in because everything except unsent offline entries lives in Supabase.

After the Play launch, in-app updates (Play Core, via `sp-react-native-in-app-updates`) can replace the "open Play Store" button; the App releases check stays as the source of truth for minimum versions.

## 4. iPhone

Pilot: the PWA updates itself on the next load after a Vercel deployment. After App Store approval: same EAS profiles (`production` channel), OTA updates work the same way; binary updates go through App Store review.

Before the first iOS build (needs an Apple Developer account; nothing here changes the Android build):

- Bundle identifier `com.diu.nfeschedule` is already set in `app.config.ts`; let EAS create the certificate and provisioning profile (`eas credentials -p ios`).
- Google sign-in: create an iOS OAuth client in Google Cloud and add the `@react-native-google-signin/google-signin` config plugin with its `iosUrlScheme` (the reversed iOS client ID); add the iOS client ID to Supabase's Google provider "Client IDs".
- Push: an APNs key in EAS credentials (`eas credentials -p ios`); Expo push tokens then work as on Android.
- Build `eas build -p ios --profile production`, test through TestFlight (`eas submit -p ios`), then App Store review. Add a release row with the App Store URL (platform iOS, channel `production`).

## 5. Web and admin panel

Every push to the main branch deploys on Vercel. `/api/version` returns the deployment id; the web app checks it when the tab regains focus and shows "A new version is available — Reload". The service worker uses `skipWaiting` only after the user taps Reload, so forms are never interrupted.

## 6. Checklist for each kind of release

- **Data / settings**: nothing to do — save in the admin panel.
- **JavaScript**: `eas update --channel production --environment production` (and the same for `preview` while pilot APKs remain, §2a); note it in the changelog.
- **Native**: bump `version` in `app.config.ts` → `eas build -p android --profile production-apk` (direct APK) / `production` (AAB, after the Play launch) → upload in Admin → App releases or Play Console → raise minimum supported version only when old builds would break.
