# 2026-12-11: Server output and adapters are out of scope

Decision: astro-electron supports Astro's static output only. `output: "server"`, on-demand rendered routes and adapters are not supported, and requests for them are answered.

Why: Electron loads the built site from `dist/` over `file://`; there is no server process to render routes. Running a Node server inside Electron is a different architecture that users can build themselves in `main.ts`.

What the integration does guarantee since 0.6.2: a route without an output file (server-rendered) does not crash the build. Astro 5+ leaves such routes out of `astro:build:done`'s `assets`, which is all the hook reads since #44 (see `astro-build-done-assets.md`).

Amended 2026-12-13: agents answer these requests but no longer close them; closing an out-of-scope request is the maintainer's decision ([close only junk](2026-12-13-close-only-junk-npm-cleanup-is-manual.md)).
