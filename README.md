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

## Install on iPhone

The service worker (offline use) requires HTTPS, so `http://<your-pc-ip>` is not enough.
Host the contents of `out/` at the root of any static HTTPS host, open it in Safari,
then Share → Add to Home Screen. Only the app's code is hosted; records and photos
stay in the phone's storage.

Data is tied to the address and the installed app. Export a backup (Settings) before
changing host, and now and then in general.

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
