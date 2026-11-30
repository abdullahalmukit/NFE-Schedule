/**
 * App releases (UPD-2, ADM-REL-1, APP_UPDATES.md §2): which installed builds
 * see the "Update available" sheet or the blocking update screen (N-15), the
 * admin's Add release form (A-15), and the over-the-air restart rule (UPD-1).
 */
import { z } from "zod";

export const RELEASE_PLATFORMS = ["android", "ios"] as const;
export type ReleasePlatform = (typeof RELEASE_PLATFORMS)[number];

export const RELEASE_CHANNELS = ["preview", "production"] as const;
export type ReleaseChannel = (typeof RELEASE_CHANNELS)[number];

export interface ReleaseRow {
  id: string;
  platform: string;
  channel: string;
  version_name: string;
  version_code: number;
  min_supported_code: number;
  download_path: string | null;
  store_url: string | null;
  notes: string | null;
  notes_bn: string | null;
  published_at?: string;
  deleted_at?: string | null;
}

export type ReleaseCheck<R extends ReleaseRow = ReleaseRow> =
  { kind: "none" } | { kind: "available"; release: R } | { kind: "required"; release: R };

/**
 * The channel an installed build reads releases from. Builds on the EAS
 * channel `production` (direct APK from 1.0.0, store builds) use
 * `production`; the pilot APKs, development builds and builds without a
 * channel use `preview`.
 */
export function releaseChannel(channel: string | null | undefined): ReleaseChannel {
  return channel === "production" ? "production" : "preview";
}

/** The build number of the running app (Android versionCode / iOS build); 0 when unknown. */
export function buildCode(raw: string | number | null | undefined): number {
  const n = typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** The newest live release of one platform and channel (highest version code). */
export function newestRelease<R extends ReleaseRow>(
  releases: readonly R[],
  platform: string,
  channel: string,
): R | null {
  let best: R | null = null;
  for (const r of releases) {
    if (r.deleted_at || r.platform !== platform || r.channel !== channel) continue;
    if (!best || r.version_code > best.version_code) best = r;
  }
  return best;
}

/**
 * UPD-2: compare the running build with the newest release. Below the
 * newest release's minimum → blocking screen; below its version code →
 * dismissible sheet, unless the user already dismissed that version
 * (`dismissedCode`; "Check for updates" passes none). An unknown build
 * number (0, e.g. a development build) never blocks.
 */
export function checkRelease<R extends ReleaseRow>(opts: {
  releases: readonly R[];
  platform: string;
  channel: string;
  runningCode: number;
  dismissedCode?: number | null;
  /**
   * When this build was installed or last updated on the phone (ms). A build
   * installed after the release was published is that release (or newer), so
   * it never sees the sheet or the blocking screen again, even when the
   * version code typed for the release does not match the APK.
   */
  installedAt?: number | null;
}): ReleaseCheck<R> {
  const release = newestRelease(opts.releases, opts.platform, opts.channel);
  if (!release || opts.runningCode <= 0) return { kind: "none" };
  const published = release.published_at ? Date.parse(release.published_at) : Number.NaN;
  if (opts.installedAt != null && opts.installedAt >= published) return { kind: "none" };
  if (opts.runningCode < release.min_supported_code) return { kind: "required", release };
  if (opts.runningCode >= release.version_code) return { kind: "none" };
  if (opts.dismissedCode != null && opts.dismissedCode >= release.version_code) {
    return { kind: "none" };
  }
  return { kind: "available", release };
}

/** Where the Download / Update button goes: the store page, else the uploaded APK. */
export function releaseLink(
  release: Pick<ReleaseRow, "store_url" | "download_path">,
  publicUrl: (path: string) => string,
): string | null {
  if (release.store_url) return release.store_url;
  return release.download_path ? publicUrl(release.download_path) : null;
}

/** An APK the phone downloads itself (pilot) — the sheet explains "Install unknown apps". */
export function isApkDownload(release: Pick<ReleaseRow, "store_url" | "download_path">): boolean {
  return !release.store_url && Boolean(release.download_path);
}

/** Release notes in the reader's language, falling back to the other one. */
export function releaseNotes(
  release: Pick<ReleaseRow, "notes" | "notes_bn">,
  locale: "en" | "bn",
): string | null {
  const notes =
    locale === "bn" ? release.notes_bn || release.notes : release.notes || release.notes_bn;
  return notes?.trim() || null;
}

/** A release requires itself when no older build may keep running. */
export function isMandatory(release: Pick<ReleaseRow, "version_code" | "min_supported_code">) {
  return release.min_supported_code >= release.version_code;
}

/**
 * Storage path for an uploaded APK in the public `app-releases` bucket: a
 * time stamp keeps every upload apart, the file name stays readable.
 */
export function releaseFilePath(fileName: string, at: Date): string {
  const stamp = at.toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const base = fileName
    .toLowerCase()
    .replace(/\.apk$/, "")
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 60);
  return `android/${stamp}-${base || "nfe-schedule"}.apk`;
}

/** Compare dotted version names numerically ("1.10.0" > "1.9.2"); missing parts count as 0. */
export function compareVersionNames(a: string, b: string): number {
  const pa = a.trim().split(".");
  const pb = b.trim().split(".");
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = Number.parseInt(pa[i] ?? "0", 10) || 0;
    const y = Number.parseInt(pb[i] ?? "0", 10) || 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/**
 * UPD-1 critical fix (`app_settings.ota.force_restart_below`): once an
 * over-the-air update has downloaded, restart at once instead of waiting
 * for the banner when the running version is below the admin's threshold.
 */
export function forceRestart(
  runningVersion: string | null | undefined,
  threshold: string | null | undefined,
): boolean {
  if (!threshold?.trim() || !runningVersion?.trim()) return false;
  return compareVersionNames(runningVersion, threshold) < 0;
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "long")
    .transform((v) => v || null);

const count = (code: string) =>
  z.coerce.number({ message: code }).int(code).min(1, code).max(2_100_000_000, code);

/**
 * A-15 Add release. `mandatory` makes the minimum the release itself, so every
 * older build sees the blocking screen. A release needs a store / download
 * link or an uploaded APK. Error messages are codes (`rel.err.<code>`).
 */
export const appReleaseForm = z
  .object({
    platform: z.enum(RELEASE_PLATFORMS, { message: "platform" }),
    channel: z.enum(RELEASE_CHANNELS, { message: "channel" }),
    version_name: z
      .string()
      .trim()
      .regex(/^\d+(\.\d+){0,3}$/, "versionName"),
    version_code: count("versionCode"),
    min_supported_code: z
      .union([z.literal(""), z.coerce.number().int("minCode").min(0, "minCode")])
      .transform((v) => (v === "" ? 0 : v)),
    mandatory: z
      .union([z.literal("on"), z.literal("")])
      .optional()
      .transform((v) => v === "on"),
    store_url: z
      .string()
      .trim()
      .refine((v) => v === "" || /^https:\/\/\S+$/i.test(v), "url")
      .transform((v) => v || null),
    download_path: z
      .string()
      .trim()
      .refine((v) => v === "" || /^[a-z0-9/_.-]+\.apk$/i.test(v), "file")
      .transform((v) => v || null),
    notes: optionalText(2000),
    notes_bn: optionalText(2000),
  })
  .superRefine((v, ctx) => {
    if (!v.store_url && !v.download_path) ctx.addIssue({ code: "custom", message: "link" });
    if (v.download_path && v.platform !== "android") {
      ctx.addIssue({ code: "custom", message: "apkAndroid" });
    }
    if (v.min_supported_code > v.version_code) ctx.addIssue({ code: "custom", message: "minCode" });
  })
  .transform(({ mandatory, ...v }) => ({
    ...v,
    min_supported_code: mandatory ? v.version_code : v.min_supported_code,
  }));

export type AppReleaseInput = z.output<typeof appReleaseForm>;

/** A-15 raise / lower the minimum of a release already published. */
export const releaseMinimumForm = z.object({
  id: z.string().uuid(),
  min_supported_code: z.coerce.number({ message: "minCode" }).int("minCode").min(0, "minCode"),
});
