<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Release, Versioning & Changelog Policy

- **Every commit/push to `social_medium_app` MUST update `src/lib/version.ts`:**
  - Bump `APP_VERSION` (patch `x.y.Z` for fixes/tweaks, minor `x.Y.0` for new features/tabs).
  - Prepend a new `ChangelogRelease` entry to `CHANGELOG` with today's date (`YYYY-MM-DD`), a clear title, and bullet points summarizing the changes.
- Pushing to `main` automatically triggers `.github/workflows/deploy.yml` (takes ~2 minutes to build and publish to `gh-pages` root / `https://app.socialmedium.space`, while preserving `/beta/`).
- **Developer-Only Beta Branch (`beta`):**
  - Pushing to `beta` automatically builds with `NEXT_PUBLIC_BASE_PATH="/beta"` and `NEXT_PUBLIC_IS_BETA="true"` and publishes only to `https://app.socialmedium.space/beta/` without affecting live users.
  - Access to `/beta/` is gated in `src/components/BetaGate.tsx` strictly to Neon One App Developers (`isAppDeveloper === true`, Custom Field 118) or active developer impersonation sessions.
  - When ready to promote beta changes to all members, merge `beta` into `main` and push `main`.

