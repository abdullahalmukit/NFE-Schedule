import type { MetadataRoute } from "next";
import { DEFAULT_LOCALE, t } from "@nfe/core";
import { tokens } from "@nfe/ui";

/** Bump when the files in public/icons change (pnpm --filter @nfe/ui build:assets). */
const ICON_VERSION = 5;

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
    // Every icon is "any maskable": a home screen shortcut made from a plain
    // "any" icon is put on a white plate by Android launchers (the white rim);
    // with only maskable icons the launcher crops the full bleed Ink to its
    // shape. The mark (56 %) sits inside the 80 % safe circle.
    icons: [192, 512].map((size) => ({
      src: `/icons/icon-${size}.png?v=${ICON_VERSION}`,
      sizes: `${size}x${size}`,
      type: "image/png",
      // Browsers read purpose as a space separated list; Next.js types allow one word.
      purpose: "any maskable" as "maskable",
    })),
  };
}
