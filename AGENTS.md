<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# FORM: instructions for coding agents

FORM is a private, local-first grooming PWA: Next.js static export, TypeScript,
Tailwind, IndexedDB. There is no backend, account or paid service, and there must
never be one. The live site is GitHub Pages at https://rendrify.github.io/form/.

## Finish every change completely

When a change is done, do all of this without waiting to be asked:

1. `npm run typecheck`
2. `npm test` (add or update tests in `tests/` for logic you change)
3. `npm run build` (static export into `out/`, plus the service worker)
4. For anything visible, check it in a browser: `npm run build && npm run preview`.
   To mirror Pages, build and serve with `NEXT_PUBLIC_BASE_PATH=/form` (in Git Bash on
   Windows, prefix `MSYS_NO_PATHCONV=1` or it rewrites `/form` into a Windows path).
5. Commit with a clear message, then `git push origin main`.
6. Pushing to `main` deploys automatically (`.github/workflows/deploy.yml`).
   Watch it with `gh run watch` and fix any failure until the deploy succeeds.

Do not commit or push if any step fails. Fix the cause first.

## Rules that must hold

- Never commit personal data, photos, backups, PINs, credentials or tokens.
  Commits use the GitHub no-reply address set in this repo's git config; keep it.
- Never change the repository's visibility.
- All user data stays on the device in IndexedDB. Never add analytics, remote
  logging, or any network call that sends user data anywhere.
- Paths under `public/` must work from a subfolder: use `asset()` from
  `src/lib/base.ts` for plain URLs (`next/link` adds the prefix itself).
- Changing the IndexedDB schema means bumping the version in `src/lib/db.ts`
  with an upgrade that keeps existing data.
- Intelligence (`src/lib/intelligence/`) must never report a finding without the
  minimum data, must label correlations as correlations, and must never change a
  routine without the user's explicit approval.
- No medical claims, attractiveness scores, or promises of physical change.
- The PIN lock is a privacy screen, not encryption. Do not describe it as more.
