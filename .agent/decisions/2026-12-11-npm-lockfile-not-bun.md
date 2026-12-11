# 2026-12-11: The repository uses npm with a lockfile, not bun

Decision: the repository commits `package-lock.json` and uses npm for development, CI and publishing, unlike the sister project `astro-bun-adapter`, which uses bun.

Why:

- The README tells users to install with npm, and Electron's install is only reliable with npm or Yarn Classic; developing with the same manager the users use avoids testing a setup nobody runs.
- `publish.yml` already published with npm (trusted publishing needs npm anyway).
- npm 11's `allowScripts` lets the fixture approve Electron's and esbuild's install scripts explicitly, while the root install runs with `--ignore-scripts`.
