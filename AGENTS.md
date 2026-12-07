# FORM: instructions for coding agents

FORM is a private, local-first grooming PWA for one person: React, Vite,
TypeScript, Tailwind CSS and IndexedDB, installed from GitHub Pages at
https://rendrify.github.io/form/. There is no backend, account, external
database, analytics or paid service, and there must never be one. Running it
costs nothing.

## Finish every change completely

When a change is done, do all of this without waiting to be asked:

1. `npm run typecheck`
2. `npm test` (add or update tests in `tests/` for logic you change)
3. `npm run build` (Vite build into `dist/`, plus the service worker)
4. `npm run e2e` (Playwright, iPhone-sized viewports, against the build served at `/form/`;
   first time on a machine: `npx playwright install chromium`)
5. For anything visible, also look at it: `npm run preview` with `BASE_PATH=/form`
   serves `dist/` the way Pages does.
6. Commit with a clear message, then `git push origin main`.
7. Pushing to `main` deploys automatically (`.github/workflows/deploy.yml`, which
   also runs the tests). Watch it with `gh run watch` and fix any failure until
   the deploy succeeds, then check the live site.

Do not commit or push if any step fails. Fix the cause first. Do not claim the
app was tested on a physical iPhone unless it actually was.

## The product rules

- Exactly three routines: Morgon, Kväll, Fixa mig (`ROUTINES` in `src/lib/types.ts`).
  Exactly three categories: Hud, Hår, Annat (`CATEGORIES`). Never add more. Hair
  presets, hair washing, weekly maintenance and Self Tan are tasks or settings
  inside these, not new routines.
- Main navigation is Rutiner, Produkter, Utveckling. Settings sit behind the
  small button in the header.
- All user-facing text is natural Swedish.
- A product that is not owned (`ownership` "confirm" or "missing") must never be
  a required task. Unowned or skipped tasks never lower a completion score.
- No SPF in scheduled routines; the person owns none.
- Completion is shared between routines through `SHARE_RULES` in
  `src/lib/schedule.ts`: Self Tan, shaving and medication once a day; teeth for a
  few hours; brows, moisturiser and styling can be repeated.
- Self Tan is never applied twice a day, its amount is never raised
  automatically, and it is never described as sun protection.
- Medication (e.g. benzoyl peroxide) appears only after the person confirms an
  active treatment. FORM never changes how often it is used and never diagnoses.
- Insights (`src/lib/insights.ts`) must never report a finding without the
  minimum data, must label correlations as correlations, and must never change a
  routine without the person's explicit approval.
- No medical claims, attractiveness scores, appearance rankings, defect
  detection, or promises of physical change. Jawline guidance is limited to
  posture, shaving and grooming.

## Privacy rules

- The repository and site are public. Never commit personal data, the private
  inventory file, photos, backups, PINs, credentials or tokens. The personal
  products and routines live in a private import file outside the repository
  (`D:\FORM-privat\`), imported on the device under Inställningar.
  Seed data in `src/lib/seed.ts` stays generic: no brands, no one's products.
- Commits use the GitHub no-reply address set in this repo's git config; keep it.
- Never change the repository's visibility.
- All user data stays on the device in IndexedDB. Never add analytics, remote
  logging, or any network call that sends user data anywhere.
- The PIN lock is a convenience lock, not encryption or strong authentication.
  Do not describe it as more. Backups can be encrypted with a passphrase.

## Technical rules

- Routing uses the URL hash (`src/lib/router.ts`) and Vite builds with
  `base: "./"`, so the same build works at `/` and `/form/`. Keep asset URLs
  relative; do not hard-code a base path.
- Dates are Stockholm days (`src/lib/dates.ts`). Before `dayStartHour` it is still
  the previous day, so the 00:30 Kväll counts towards the day before; events keep
  their real timestamp.
- Changing the IndexedDB schema means bumping `DB_VERSION` in `src/lib/db.ts`
  with an upgrade that keeps existing data, and converting old backups in
  `src/lib/backup.ts`. Never clear user records during an update. Old stores are
  kept (`LEGACY_STORES`).
- The service worker (`scripts/sw.template.js`) precaches the whole build so the
  app works offline. It never touches IndexedDB.
