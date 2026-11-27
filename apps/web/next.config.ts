import type { NextConfig } from "next";

/** One id per deployment: the page and `/api/version` compare it (UPD-4). */
const BUILD_ID =
  process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now());

const config: NextConfig = {
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@nfe/core", "@nfe/ui", "@nfe/parser"],
  // File readers for the master data import load at run time in Node, not bundled.
  serverExternalPackages: ["pdfjs-dist", "word-extractor"],
  // Do not write an AGENTS.md file into the app on `next dev`.
  agentRules: false,
  env: { NEXT_PUBLIC_BUILD_ID: BUILD_ID },
  async headers() {
    // The service worker must always be checked for a new version.
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] }];
  },
};

export default config;
