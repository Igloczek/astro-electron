# 2026-12-11: Build the Electron entries once, from astro:build:done

**Superseded in 1.0.0** by `2026-12-11-vite-plugin-electron-1x.md`: with vite-plugin-electron 1.x the workaround broke ESM projects and is no longer needed. It applied to 0.6.2 only.

Problem: on Astro 6 and 7 every `astro build` crashed with `ENOENT`. vite-plugin-electron 0.29's build plugin writes a placeholder `index.html` into the project root during a Vite build and removes it afterwards without awaiting. Astro 6+ runs several Vite environment builds; the others picked up the placeholder, and the cleanup failed.

Decision: during `astro build` the integration keeps vite-plugin-electron's plugins out of Astro's Vite builds, except that they still receive Vite's resolved config. vite-plugin-electron's `closeBundle` hook (which builds `main` and `preload` into `dist-electron`) is then called exactly once from `astro:build:done`. `astro dev` is unchanged and still uses the plugin as is.

Why this approach:

- It keeps the integration a thin layer: the Electron build is still vite-plugin-electron's own, with its defaults and the user's forwarded options.
- Running it once after Astro is finished cannot race Astro's builds, and does not depend on how many Vite builds a given Astro major runs, so the same code works from Astro 4 to 7.
- It needs no patch or fork of vite-plugin-electron.

Proof: the fixture failed on Astro 6.4.8, 7.0.9, 7.4.14 and 7.5.0 without it, and passes on Astro 4.0.0 through 7.5.0 with it (PR #12, commit a7ac346).
