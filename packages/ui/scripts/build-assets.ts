/**
 * Builds every logo file from the one logo (LOGO_SVG in src/logo.ts):
 * pnpm --filter @nfe/ui build:assets
 * Outputs are committed; run again only when the logo or brand colours change.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import {
  LOGO_MARK_SVG,
  LOGO_MONO_SVG,
  LOGO_SVG,
  logoSvg,
  WEB_LOGO_MONO_SVG,
  WEB_LOGO_SVG,
  webLogoSvg,
} from "../src/logo";
import { tokens } from "../src/tokens";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const ink = tokens.brand.ink;
/** Square corners for opaque icons (the launcher or OS rounds them). */
const FULL = logoSvg(0);
/** The web logo full bleed: exactly design file NFE_Schedule_Logo.svg. */
const WEB_FULL = webLogoSvg(0);

/** Width of an SVG view box (the render density follows it). */
function boxOf(svg: string): number {
  const m = /viewBox="[d.-]+ [d.-]+ ([d.]+)/.exec(svg);
  return m ? Number(m[1]) : 100;
}

function write(path: string, data: string | Buffer) {
  const full = root + path;
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, data);
  console.log(`wrote ${path}`);
}

/**
 * The logo as a PNG. `fill` = share of the canvas the logo takes; `background`
 * fills the rest (and the logo's rounded corners) for icons that may not be
 * transparent. Ink on Ink keeps the design identical.
 */
async function png(
  path: string,
  size: number,
  fill: number,
  background?: string,
  svg: string = LOGO_SVG,
) {
  const inner = Math.round(size * fill);
  const logo = await sharp(Buffer.from(svg), { density: 72 * (inner / boxOf(svg)) * 2 })
    .resize(inner, inner)
    .png()
    .toBuffer();
  const pad = Math.floor((size - inner) / 2);
  const out = await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: background ?? { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: logo, left: pad, top: pad }])
    .png()
    .toBuffer();
  write(path, out);
}

// The logo itself.
write("packages/ui/assets/logo.svg", LOGO_SVG);
write("apps/web/app/icon.svg", WEB_LOGO_SVG);

// Mobile (apps/mobile/app.config.ts). Store icons must be opaque: Ink behind the corners.
await png("apps/mobile/assets/icon.png", 1024, 1, ink, FULL);
// Adaptive icon: the mark alone inside the 66 % safe zone; background colour Ink in app.config.ts.
await png("apps/mobile/assets/adaptive-icon.png", 1024, 0.4, undefined, LOGO_MARK_SVG);
// Splash: the mark on Ink (background colour in app.config.ts); Android shows it in a circle.
await png("apps/mobile/assets/splash-icon.png", 512, 0.56, undefined, LOGO_MARK_SVG);
// Push notification icon (expo-notifications): white mark on transparent.
await png("apps/mobile/assets/notification-icon.png", 96, 0.8, undefined, LOGO_MONO_SVG);

// Web (Next.js file conventions + PWA icons): the web logo.
await png("apps/web/public/icons/favicon-32.png", 32, 1, undefined, WEB_LOGO_SVG);
await png("apps/web/app/apple-icon.png", 180, 1, ink, WEB_FULL);
// Home screen icons are full bleed Ink: no transparent corners for a launcher to fill white.
await png("apps/web/public/icons/icon-192.png", 192, 1, ink, WEB_FULL);
await png("apps/web/public/icons/icon-512.png", 512, 1, ink, WEB_FULL);
// Web Push badge (status bar): white mark on transparent.
await png("apps/web/public/icons/badge-96.png", 96, 0.8, undefined, WEB_LOGO_MONO_SVG);
// Maskable: the same full bleed logo; its mark (42 %) sits inside the 80 % safe
// circle, so launchers crop it to their shape without a white rim.
await png("apps/web/public/icons/maskable-192.png", 192, 1, ink, WEB_FULL);
await png("apps/web/public/icons/maskable-512.png", 512, 1, ink, WEB_FULL);
