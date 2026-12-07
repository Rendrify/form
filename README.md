# FORM

A private grooming and self-improvement log, built as an installable PWA.
Next.js (static export), TypeScript, Tailwind CSS, IndexedDB. No server, accounts or analytics.

## Run

```
npm install
npm run dev        # development, http://localhost:3000
npm run build      # static export to ./out, plus the service worker
npm run preview    # serve ./out on http://localhost:3211
npm test
npm run typecheck
```

## Live app and deployment

https://rendrify.github.io/form/

Every push to `main` runs the typecheck, tests and build in GitHub Actions and
publishes `out/` to GitHub Pages. Only the app's code is published; records and
photos stay in the browser storage of the device that created them.

## Install on iPhone

Open https://rendrify.github.io/form/ in Safari, tap Share, then Add to Home Screen.
It then opens full screen and works offline.

Data is tied to the address and the installed app. Export a backup (Settings) before
changing address, and now and then in general.

## PIN lock

Settings → Privacy lock. The PIN is stored only as a salted hash, is never included
in backups, and cannot be recovered; a forgotten PIN means erasing the data on that
device. It is a privacy screen, not encryption.

## Reminders

Web notifications only fire while FORM is open or recently backgrounded. For alerts
when it is closed, export your routines to Calendar from Settings (re-export after
changing times).

## Intelligence

Rule-based and entirely local, in `src/lib/intelligence/`. No AI service is involved.

- A comparison needs at least 3 records on each side; below that it reports "not enough data".
- A gap is reported only if it is at least 0.5 points and about twice what the scatter explains.
- Findings are labelled as your record, a correlation, or an experiment result.
- One experiment runs at a time.
- Routines are edited only when you approve a change, and approved changes can be undone.

## Layout

- `src/app/` one folder per screen
- `src/lib/db.ts` IndexedDB store, backup and restore
- `src/lib/seed.ts` starter products, routines and schedules
- `src/lib/logic.ts` completion, streak and due-date rules
- `scripts/build-sw.mjs` precaches the export for offline use
