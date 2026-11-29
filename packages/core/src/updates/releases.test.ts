import { describe, expect, it } from "vitest";
import {
  appReleaseForm,
  buildCode,
  checkRelease,
  compareVersionNames,
  forceRestart,
  isApkDownload,
  isMandatory,
  newestRelease,
  releaseChannel,
  releaseFilePath,
  releaseLink,
  releaseMinimumForm,
  releaseNotes,
  type ReleaseRow,
} from "./releases";

function rel(over: Partial<ReleaseRow>): ReleaseRow {
  return {
    id: over.id ?? `r${over.version_code ?? 1}`,
    platform: "android",
    channel: "preview",
    version_name: "1.0.0",
    version_code: 1,
    min_supported_code: 1,
    download_path: "android/preview/nfe-schedule-1.apk",
    store_url: null,
    notes: null,
    notes_bn: null,
    deleted_at: null,
    ...over,
  };
}

const releases = [
  rel({ version_code: 3, min_supported_code: 1 }),
  rel({ version_code: 5, min_supported_code: 2 }),
  rel({ version_code: 9, min_supported_code: 9, deleted_at: "2026-11-27T00:00:00Z" }),
  rel({ version_code: 7, channel: "production", min_supported_code: 6 }),
  rel({ version_code: 8, platform: "ios", min_supported_code: 8 }),
];

describe("newestRelease", () => {
  it("takes the highest live code of the platform and channel", () => {
    expect(newestRelease(releases, "android", "preview")?.version_code).toBe(5);
    expect(newestRelease(releases, "android", "production")?.version_code).toBe(7);
    expect(newestRelease(releases, "ios", "production")).toBeNull();
  });
});

describe("checkRelease", () => {
  const check = (runningCode: number, dismissedCode?: number) =>
    checkRelease({ releases, platform: "android", channel: "preview", runningCode, dismissedCode });

  it("blocks below the newest release's minimum", () => {
    expect(check(1)).toMatchObject({ kind: "required", release: { version_code: 5 } });
  });
  it("offers a newer version", () => {
    expect(check(2)).toMatchObject({ kind: "available", release: { version_code: 5 } });
    expect(check(4).kind).toBe("available");
  });
  it("says nothing when up to date or ahead", () => {
    expect(check(5).kind).toBe("none");
    expect(check(6).kind).toBe("none");
  });
  it("hides a dismissed version until a newer one arrives", () => {
    expect(check(3, 5).kind).toBe("none");
    expect(check(3, 4).kind).toBe("available");
  });
  it("a dismissal never hides the blocking screen", () => {
    expect(check(1, 5).kind).toBe("required");
  });
  it("never blocks an unknown build number", () => {
    expect(check(0).kind).toBe("none");
  });
  it("says nothing once installed after the release was published", () => {
    const at = "2026-11-20T10:00:00Z";
    const dated = [rel({ version_code: 9, min_supported_code: 9, published_at: at })];
    const run = (installedAt: number | null) =>
      checkRelease({
        releases: dated,
        platform: "android",
        channel: "preview",
        runningCode: 1,
        installedAt,
      }).kind;
    expect(run(Date.parse(at) - 1)).toBe("required");
    expect(run(Date.parse(at) + 60_000)).toBe("none");
    expect(run(null)).toBe("required");
    expect(check(1).kind).toBe("required"); // no install time: unchanged
  });
  it("says nothing without releases", () => {
    expect(
      checkRelease({ releases: [], platform: "android", channel: "preview", runningCode: 1 }).kind,
    ).toBe("none");
  });
});

describe("small helpers", () => {
  it("maps channels", () => {
    expect(releaseChannel("production")).toBe("production");
    expect(releaseChannel("preview")).toBe("preview");
    expect(releaseChannel("development")).toBe("preview");
    expect(releaseChannel(null)).toBe("preview");
  });
  it("reads build codes", () => {
    expect(buildCode("12")).toBe(12);
    expect(buildCode(4)).toBe(4);
    expect(buildCode(null)).toBe(0);
    expect(buildCode("x")).toBe(0);
  });
  it("prefers the store link", () => {
    const url = (p: string) => `https://cdn/${p}`;
    expect(releaseLink(rel({ store_url: "https://play/x" }), url)).toBe("https://play/x");
    expect(releaseLink(rel({}), url)).toBe("https://cdn/android/preview/nfe-schedule-1.apk");
    expect(releaseLink(rel({ download_path: null }), url)).toBeNull();
    expect(isApkDownload(rel({}))).toBe(true);
    expect(isApkDownload(rel({ store_url: "https://play/x" }))).toBe(false);
  });
  it("picks notes in the reader's language", () => {
    expect(releaseNotes(rel({ notes: "Fix", notes_bn: "ঠিক" }), "bn")).toBe("ঠিক");
    expect(releaseNotes(rel({ notes: "Fix", notes_bn: null }), "bn")).toBe("Fix");
    expect(releaseNotes(rel({ notes: " ", notes_bn: null }), "en")).toBeNull();
  });
  it("knows a mandatory release", () => {
    expect(isMandatory(rel({ version_code: 4, min_supported_code: 4 }))).toBe(true);
    expect(isMandatory(rel({ version_code: 4, min_supported_code: 2 }))).toBe(false);
  });
  it("names APK files", () => {
    const at = new Date("2026-11-27T10:20:30Z");
    expect(releaseFilePath("NFE Schedule 1.3 (preview).APK", at)).toBe(
      "android/20261127102030-nfe-schedule-1.3-preview.apk",
    );
    expect(releaseFilePath("..apk", at)).toBe("android/20261127102030-nfe-schedule.apk");
  });
  it("compares version names", () => {
    expect(compareVersionNames("1.10.0", "1.9.2")).toBe(1);
    expect(compareVersionNames("1.2", "1.2.0")).toBe(0);
    expect(compareVersionNames("0.1.0", "0.2")).toBe(-1);
  });
  it("forces a restart only below the threshold", () => {
    expect(forceRestart("0.1.0", "0.2.0")).toBe(true);
    expect(forceRestart("0.2.0", "0.2.0")).toBe(false);
    expect(forceRestart("0.1.0", null)).toBe(false);
    expect(forceRestart("0.1.0", "")).toBe(false);
  });
});

describe("appReleaseForm", () => {
  const base = {
    platform: "android",
    channel: "preview",
    version_name: "1.3.0",
    version_code: "14",
    min_supported_code: "10",
    store_url: "",
    download_path: "android/preview/nfe-schedule-14.apk",
    notes: " Faster sync ",
    notes_bn: "",
  };

  it("accepts an APK release", () => {
    expect(appReleaseForm.parse(base)).toEqual({
      platform: "android",
      channel: "preview",
      version_name: "1.3.0",
      version_code: 14,
      min_supported_code: 10,
      store_url: null,
      download_path: "android/preview/nfe-schedule-14.apk",
      notes: "Faster sync",
      notes_bn: null,
    });
  });
  it("mandatory sets the minimum to the release itself", () => {
    expect(appReleaseForm.parse({ ...base, mandatory: "on" }).min_supported_code).toBe(14);
  });
  it("an empty minimum blocks nobody", () => {
    expect(appReleaseForm.parse({ ...base, min_supported_code: "" }).min_supported_code).toBe(0);
  });
  it("needs a link or a file", () => {
    const r = appReleaseForm.safeParse({ ...base, download_path: "" });
    expect(r.success ? null : r.error.issues[0]?.message).toBe("link");
  });
  it("accepts a store link instead", () => {
    const r = appReleaseForm.parse({
      ...base,
      channel: "production",
      download_path: "",
      store_url: "https://play.google.com/store/apps/details?id=com.diu.nfeschedule",
    });
    expect(r.store_url).toContain("play.google.com");
  });
  it("rejects bad values", () => {
    const code = (over: Record<string, string>) => {
      const r = appReleaseForm.safeParse({ ...base, ...over });
      return r.success ? null : r.error.issues[0]?.message;
    };
    expect(code({ version_name: "v1" })).toBe("versionName");
    expect(code({ version_code: "0" })).toBe("versionCode");
    expect(code({ version_code: "abc" })).toBe("versionCode");
    expect(code({ min_supported_code: "15" })).toBe("minCode");
    expect(code({ store_url: "http://x" })).toBe("url");
    expect(code({ platform: "ios" })).toBe("apkAndroid");
    expect(code({ platform: "web" })).toBe("platform");
  });
  it("parses the minimum form", () => {
    expect(
      releaseMinimumForm.parse({
        id: "6f1c2a6e-1b5e-4c55-9f3e-2b1a1e0c1d2f",
        min_supported_code: "3",
      }),
    ).toEqual({ id: "6f1c2a6e-1b5e-4c55-9f3e-2b1a1e0c1d2f", min_supported_code: 3 });
  });
});
