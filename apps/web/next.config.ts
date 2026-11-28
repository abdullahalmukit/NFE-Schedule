import { withSentryConfig } from "@sentry/nextjs/config";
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

// Source maps go to Sentry only when Vercel has SENTRY_AUTH_TOKEN, SENTRY_ORG
// and SENTRY_PROJECT; otherwise the build stays as it is (errors are still
// reported, with minified stack traces).
const uploadSourceMaps = Boolean(
  process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT,
);

export default uploadSourceMaps
  ? withSentryConfig(config, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: true,
    })
  : config;
