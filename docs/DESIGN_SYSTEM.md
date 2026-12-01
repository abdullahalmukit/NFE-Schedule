# Design system

Sources: `design/logo-sheet.png` (logo, palette) and `design/app-screens-reference.pdf` (8 screens, the visual direction). Tokens: `design/tokens.json` → `packages/ui` (Tailwind v4 theme CSS for web, theme object for React Native). Never hard-code a colour or size in a screen; use tokens. ESLint fails on any raw hex colour (`#abc`, `#aabbcc`, `#aabbccdd`) outside `packages/ui`.

## 1. Brand

- **One logo, everywhere:** the app icon design from the logo sheet — an Ink `#14321F` rounded square holding three light Ground `#F3F6F1` squares and a green leaf `#5FD18A` in a 2×2 grid (a routine grid that grows). There are no other variants: no horizontal lockup, no reversed or mark-only version.
- Source: `LOGO_SVG` in `packages/ui/src/logo.ts`, written to `packages/ui/assets/logo.svg` by `pnpm --filter @nfe/ui build:assets`. The same command builds the app icon (logo on Ink, opaque), Android adaptive icon (logo in the safe zone, background Ink), splash (logo on Ink), favicon (`apps/web/app/icon.svg`), Apple touch icon and PWA icons (every PWA icon is "any maskable": full bleed Ink, so Android launchers crop it to their shape instead of putting it on a white plate). The web icons use `WEB_LOGO_SVG`.
- In the apps: `<Logo size={...} />` from `@nfe/ui/web` or `@nfe/ui/native` — sign-in, admin top bar, splash, gallery, everywhere. When the app name is needed next to it ("NFE Schedule"), it is ordinary text beside the logo, not part of it.
- Admin logo (`branding.logo_path`): replaces this one logo in the apps. Web: `logoOverrideStyle(url)` on `<html>` sets `--nfe-logo-image`; mobile: `<UiProvider logoUrl={url}>`. The installed app icon, splash and favicon stay the built-in logo (they need a new build).
- Palette: Ink `#14321F`, Leaf `#2FA35A`, Ground `#F3F6F1`, logo leaf `#5FD18A`. Wordmark text uses Space Grotesk.

## 2. Themes

**Dark (default)** — background `#0A0F1C`, cards `#131A2B`, raised `#1A2338`, borders `#253049`, text `#F1F5F9`, muted `#9AA8C0`, accent mint `#34E39A` with dark text on it, warning amber `#FFB547`, info blue `#62B0FF`, danger `#FF7A85`, purple `#B79DFF` (ui-refresh: more vibrant than the first mockups).

**Gradients** (`tokens.gradient`, the same in both themes; white text `ON_GRADIENT` passes AA on every stop): hero (green → teal → indigo: next class, profile, menu card), ocean, sunset, berry, forest, amber (tiles, date tiles, day headers, badges). Headline text uses a theme-colour gradient (accent → info → purple, `TEXT_GRADIENT`). Class cards blend each course colour into the next palette colour (`courseTone().fill2`).

**Light** — built on the logo: background Ground `#F3F6F1`, cards white, raised `#ECF1EA` (chips, tiles and pills on a white card), text Ink `#14321F`, accent Leaf Dark `#1E7A43` with white text, warning `#94600F`, info `#2A66A8`, danger `#B23A44`. Leaf `#2FA35A` itself is too light for text and white labels to pass AA; it stays in the logo and icons. The warning, info and danger values are darker than the first draft for the same reason (checked by `packages/ui/src/theme.test.ts`).

Both themes also have `purple` / `purpleSoft` for the fourth menu tile (Notes).

Theme follows the system by default; Settings → Theme: System / Dark / Light.

## 3. Type

| Role | Font | Size / weight | Used for |
|---|---|---|---|
| Display | Space Grotesk | 28 / 700 | "No classes today", screen titles ("Routine", "Empty rooms") |
| Title | Space Grotesk | 21 / 700 | Card titles (next class), room numbers |
| Heading | Inter | 17 / 600 | Section headings ("Sunday, 8 November", "This week") |
| Body | Inter | 15 / 400–600 | Class titles, list rows |
| Small | Inter | 13 / 400 | Code · teacher · room lines, helper text |
| Caption | Inter | 11 / 600, uppercase, letter-spacing .06em | "NEXT CLASS · TOMORROW", "STEP 2 OF 2", "MY SCHEDULE" |

Bangla: Hind Siliguri for Bangla text at the same sizes (line height +10 %). Numbers in Bangla mode use Bangla digits (`packages/core/format/digits.ts`). Times always as `08:20`, 12-hour style without am/pm to match the department file, with 24-hour available in Settings.

## 4. Shape and spacing

Radius: chips 10, buttons 14, cards 18, sheets 26, pills full. Screen padding 16 (phone). Gaps 8 / 12 / 16 / 24. Touch targets ≥ 44 px. Cards have no shadow in dark mode; a 1 px border or slightly lighter surface separates them.

## 5. Components (from the mockups)

| Component | Notes |
|---|---|
| Choice chip | Batch / section / lab group pickers: unselected = surface with border, selected = accent fill, dark text. Lab groups as two wide chips. |
| Primary button | Full width, accent fill, 56 px tall, bold label ("Show my routine"). |
| Next-class card | Hero gradient, white text, sparkle caption, Space Grotesk title, code · type, then time / initial / room as translucent pills. |
| Class row (Home list) | Coloured time tile (course colour, tinted bg + coloured text) + title + "code · initial · room". |
| Class card (Routine daily) | Compact (12 px padding), course-colour gradient; title, "code · Lab/Theory", small chips for teacher and room; lab-group badge top-right; status as a pill; time rail on the left: start, dotted line, end. |
| Free-time block | Full width, accent dashed border on accent-soft, coffee icon, "Free time", range, accent duration pill. |
| Segmented control | Daily / Weekly. |
| Date strip | 7 day chips, today/selected filled accent. |
| Info banner | Surface card with icon (amber for attention, accent for refresh/version). |
| Teacher header | Round avatar with initial in accent on dark green, name, designation, department; Call (primary) and Email (secondary) buttons. |
| "Teaches you" card | Accent border, caption in accent. |
| Week schedule rows | Day label + time/section pills; the student's own class highlighted in accent. |
| Tabs with underline | Academics: Exams / Deadlines / Notices. |
| Date tile | `[MON]` over `[DD]` in a raised square, or on a gradient (exams sunset, deadlines ocean). |
| Status pills | Amber "In class time", neutral "Syllabus: …", room. |
| Room card | Building small, number large (Space Grotesk), "Lab" info pill. |
| Menu tiles / Quick tiles | Tinted tiles with gradient icon squares; Quick access is a 4-column grid of gradient icons over short labels. |
| Empty state | Gradient round badge with icon, title, short body ("You have no classes today."). |
| Profile card | Hero gradient, photo with white ring, name, department, batch line, translucent "View profile" button. |
| Settings list | Grouped rows with an optional tinted icon square, title, subtitle, chevron. |
| Bottom nav | 5 tabs, icon + label, active in accent with an accent-soft pill behind the icon. |
| Admin | Desktop layout: side menu (`AdminSidebar`: app name "NFE Schedule **Admin**", grouped links with icons, active link in accent-soft, icon rail when collapsed, drawer on small screens) and a compact top bar (`AdminTopBar`: group › page, user, Sign out); stepper; stat cards; data tables with inline inputs; right column panels ("Batches in this file", "Checks"); "New" green pill, count pills in amber. |

## 6. Course colours

`coursePalette.colors`: six colours, the same in both themes; class cards (daily and weekly) use them a step darker (`cardShade` 0.35 toward black) so they do not glare, and the Home time tiles use soft tints of the pure colours — `#AE335A` raspberry, `#F94A1B` orange-red, `#FC9907` amber, `#A2AB25` olive, `#2C767A` teal, `#3B4D9A` indigo (Mukit's RYB six-colour palette). Text on a colour is white or dark ink (`inkLight` / `inkDark`), whichever contrasts more; the card shades into a deeper (white text) or lighter (dark text) tone of the same colour; teacher / room chips get a matching translucent backing. AA is checked for every colour, shade and tint in `theme.test.ts`.

Which colour a class gets (`packages/core/src/format/course-color.ts`):
- **Routine and Home:** `sectionColorMap` gives every course of the section (all versions, plus the student's extra courses) its own colour while the six last, the same on both screens; `colorSequence` then makes sure two classes in a row never share a colour — even the same course twice — in the daily list, each weekly row and Home's today list.
- **Other screens** (course, room, What changed): `courseColorIndex`, a stable hash of the course code.

## 7. Motion and feedback

Sections rise in (fade + 8 px, 320 ms; staggered on Home and Menu; `animate-rise` on the web, `<Rise>` on the phone); the next-class gradient drifts slowly on the web; cards lift 2 px on hover; everything is still when "reduce motion" is on. 200 ms ease for sheets and tab changes; swipe between days follows the finger; skeletons instead of spinners on first load; toasts at the bottom above the nav; haptic tick on chip selection (mobile).

## 8. Accessibility

Contrast AA in both themes (check accent text on course colours); every icon button has a label; Dynamic Type / font scaling up to 130 % without clipping; never rely on colour alone (lab badge text, "Changed" text label).

## 9. In code (`packages/ui`)

| Entry | Contents |
|---|---|
| `@nfe/ui` | `tokens`, `getTheme`, `courseTone`, `toneColors`, contrast helpers, `LOGO_SVG`, icon names, gallery sample data |
| `@nfe/ui/theme.css` | Tailwind v4 theme generated from the tokens (`pnpm --filter @nfe/ui build:css`); colours are CSS variables, so `data-theme="dark"` / `"light"` switches them, otherwise the system decides |
| `@nfe/ui/web` | React DOM components (Tailwind classes) |
| `@nfe/ui/native` | React Native components, `UiProvider` (theme preference + locale), `Text` with the type scale (Hind Siliguri in Bangla), `FONT` names |

Generated assets: `pnpm --filter @nfe/ui build:assets` writes `packages/ui/assets/logo.svg` and every icon from `LOGO_SVG` (see §1).

Galleries (development only): web `/dev/ui` (dark and light side by side), mobile `/dev/ui` (theme switch at the top).
