# 2024-01-23: Packaging, signing and auto-update are out of scope

Decision: astro-electron covers `astro dev` and `astro build` only. Packaging into installers, code signing, notarization and auto-update are left to Electron Forge or electron-builder; the README recommends Electron Forge.

Why: those tools already solve packaging well and change often; duplicating them would make this a large, fragile project instead of a thin integration. The build output (`dist/` plus `dist-electron/` and the `package.json` `main` field) is all a packager needs.

Issues asking for packaging features are answered with a pointer to those tools and closed.

Amended 2026-12-13: agents answer these requests but no longer close them; closing an out-of-scope request is the maintainer's decision ([close only junk](2026-12-13-close-only-junk-npm-cleanup-is-manual.md)).
