import type { MetadataRoute } from "next";
import { DEFAULT_LOCALE, t } from "@nfe/core";
import { tokens } from "@nfe/ui";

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
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
