# Pilot launch checklist

Steps to take NFE Schedule live for the pilot batch (proposal 12.4). Everything here is a dashboard click or a command run once by the owner; no step needs a script or a manual database edit. Tick each box in order.

## 1. Code and database

- [ ] Push `main` to GitHub.
- [ ] `supabase db push --dry-run`: the list must show only migrations not yet pushed (in date order).
- [ ] `pnpm db:push`, then `pnpm db:types` and commit the types if they changed.
- [ ] `pnpm db:test`: every check passes on the live project.

## 2. Error tracking (Sentry, free tier)

1. [ ] Create an account at sentry.io and two projects: one **Next.js** (web) and one **React Native** (phone).
2. [ ] Copy each project's DSN (a DSN is not a secret; it only allows sending errors).
3. [ ] Vercel → Project → Environment Variables: `NEXT_PUBLIC_SENTRY_DSN` = web DSN (Production and Preview).
4. [ ] EAS (expo.dev → Project → Environment variables, or `eas env:create`): `EXPO_PUBLIC_SENTRY_DSN` = phone DSN, for the preview and production environments, visibility "Plain text".
5. Optional, for readable stack traces: create a Sentry auth token (Settings → Auth Tokens, scope `project:releases`) and set `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` in Vercel (web project) and as EAS secrets (phone project). Without them errors are still reported, with minified stack traces.

With no DSN set, nothing is sent (local development stays silent). No cookies, IP addresses or emails are sent (`sendDefaultPii: false`) and there is no performance tracing.

## 3. Web on Vercel (production)

- [ ] Vercel → Add New Project → import the GitHub repository, **Root Directory** `apps/web`.
- [ ] Environment variables (Production): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` (a long random string), `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `NEXT_PUBLIC_SENTRY_DSN`. Keep "Automatically expose System Environment Variables" on (the app reads `VERCEL_ENV`).
- [ ] Deploy. The daily cron (`apps/web/vercel.json`, 00:00 UTC = 06:00 Dhaka) calls `/api/cron/daily`; Vercel sends `CRON_SECRET` with it. Check Vercel → Project → Cron Jobs after the first day: status 200.
- [ ] Supabase → Authentication → URL Configuration: add the Vercel production URL to Site URL / Redirect URLs.
- [ ] Web Push: generate VAPID keys (`npx web-push generate-vapid-keys`), set them in Vercel (above) and as Edge Function secrets: `supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:<department email>`.

## 4. Phone APK (preview)

- [ ] Firebase: Android app `com.diu.nfeschedule`, download `google-services.json`, give it to EAS as the file variable `GOOGLE_SERVICES_JSON`; upload the FCM V1 key with `eas credentials`.
- [ ] `eas build -p android --profile preview`. The first APK must contain `expo-updates`, so every later JS change can arrive over the air.
- [ ] Install on a test phone and check: sign in, choose class, routine offline (airplane mode), a test push, Settings → Check for updates.
- [ ] Admin → **App releases → Add release**: upload the APK (or the EAS download link), version, notes.

## 5. Real data (department office, from the admin panel)

Follow `docs/guides/admin-guide.en.md` sections 1–3:

- [ ] Settings: semester, time slots, week, sign-in domains. Keep **"New accounts are active at once" on**: there is no Users page for approving accounts yet.
- [ ] Batches, rooms.
- [ ] Faculty and courses from the department's lists (Import from a file → Download template → Apply). Teacher emails must be the ones they sign in with.
- [ ] Upload the current routine `.docx` → review → **Publish to students**.
- [ ] Settings → Home & tabs: put the Home cards in the wanted order (Quick access is new).
- [ ] Approve the pilot batch's CRs (CR requests).

## 6. During the pilot

- Share the APK link and the web address with the pilot batch; iPhone users open the web app in Safari and add it to the Home Screen (push needs iOS 16.4+).
- Give CRs `docs/guides/cr-guide.bn.md` (or the English one).
- Watch Sentry for new errors and Admin → Reports for wrong routine data. Each fix gets its own `pilot-fixes-*` branch.
- Gate 3 measures (proposal 12.4): adoption, accuracy, fewer queries to the office, a short survey.
