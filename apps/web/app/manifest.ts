import type { MetadataRoute } from "next";
import { DEFAULT_LOCALE, t } from "@nfe/core";
import { tokens } from "@nfe/ui";

/** Bump when the files in public/icons change (pnpm --filter @nfe/ui build:assets). */
const ICON_VERSION = 2;

/** Web app manifest (`/manifest.webmanifest`): installable PWA (SYNC-5). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: t(DEFAULT_LOCALE, "app.name"),
    short_name: t(DEFAULT_LOCALE, "app.name"),
    description: t(DEFAULT_LOCALE, "app.tagline"),
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: tokens.color.dark.bg,
    theme_color: tokens.color.dark.bg,
    // `?v=` changes when the icon files change, so phones that installed the
    // app fetch the new icons instead of keeping the old (white rimmed) ones.
    icons: [
      { src: `/icons/icon-192.png?v=${ICON_VERSION}`, sizes: "192x192", type: "image/png" },
      { src: `/icons/icon-512.png?v=${ICON_VERSION}`, sizes: "512x512", type: "image/png" },
      {
        src: `/icons/maskable-192.png?v=${ICON_VERSION}`,
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: `/icons/maskable-512.png?v=${ICON_VERSION}`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
