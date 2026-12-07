# FORM

A private, everyday grooming assistant, built as an installable PWA.
React, Vite, TypeScript, Tailwind CSS and IndexedDB. No server, accounts, analytics
or running costs.

https://rendrify.github.io/form/

## What it does

- Three routines, **Morgon**, **Kväll** and **Fixa mig**, each split into **Hud**,
  **Hår** and **Annat**. Every step has its product, amount, instructions,
  warnings and schedule, and can be done, skipped or marked not needed today.
- One shared completion system: what you did in Morgon is recognised in Fixa mig.
- Guided mode: one step at a time with amount, instructions and a timer.
- Self Tan with a building and a maintenance phase, never twice a day.
- Products in Hud, Hår and Annat, with ownership, instructions and usage history.
- Utveckling: hair tests rated over the day, skin notes, private progress photos
  and local, rule-based insights that never change a routine without approval.
- Four-digit PIN, encrypted backups, full deletion.

The starter content is generic. Personal products and routines are imported from a
private file that is never part of this repository.

## Run

```
npm install
npm run dev        # development
npm run build      # build to ./dist, plus the service worker
npm run preview    # serve ./dist (BASE_PATH=/form mirrors GitHub Pages)
npm run typecheck
npm test           # logic tests
npm run e2e        # Playwright on iPhone-sized viewports, after a build
```

Every push to `main` runs the typecheck, tests, build and browser tests in GitHub
Actions and publishes `dist/` to GitHub Pages.

## Install on iPhone

Open the site in Safari, tap Share, then Add to Home Screen. It opens full screen and
works offline. Records live only in that installed app's storage on that phone: they
do not sync between devices, and the system can remove them, so export a backup now
and then.

## Privacy

Nothing is sent anywhere. The PIN is a convenience lock stored as a salted hash, not
encryption. Backups can be encrypted with a passphrase (AES-256-GCM, PBKDF2).
