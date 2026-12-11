# 2026-12-11: Move to vite-plugin-electron 1.x and drop the build-once workaround (1.0.0)

Decision (maintainer, 2026-12-11): the dependency moves from `^0.29.0` to `^1.2.0` in 1.0.0, together with the floor raise (`2026-12-11-raise-floors-astro-7.4.7-electron-42.11.16.md`). Dependabot PR #13 is superseded.

Why it had to wait for the floor raise: vite-plugin-electron 1.1.2 requires Vite 6 or newer as a peer, and Astro 4 ships Vite 5. With Astro 7.4.7 as the floor (Vite 8), npm dedupes to Astro's own Vite.

What changed for users: nothing they write. `main` (`entry`, `onstart`, `vite`), `preload` (`input`, `onstart`, `vite`) and `renderer` have the same shape and are still forwarded as they are. 1.x also accepts an array of preload entries; the integration keeps its single-object `preload` option (an array would be an API change for a council).

The build-once workaround (`2026-12-11-build-electron-once-after-astro-build.md`) is gone. Evidence:

- 1.x renamed its plugins (`vite-plugin-electron:dev` / `vite-plugin-electron:prod`) and decides between ESM and CommonJS output for main in the build plugin's `configResolved`. Holding the plugin back and calling its `closeBundle` from `astro:build:done` built the fixture's main process as CommonJS in a `"type": "module"` project; Electron failed with `require is not defined in ES module scope`.
- With the build plugin registered in Astro's Vite builds as is, the fixture's build and dev flows pass on Astro 7.4.7 and 7.5.0: 1.x awaits and reference-counts its placeholder `index.html` cleanup, which was the 0.29 crash.
- Cost: on Astro 7 the Electron entries are built once per Astro Vite build that includes the plugin (twice), as vite-plugin-electron does with any multi-build setup.

Test: `test/unit/electron-build.test.js` asserts the build plugin reaches Vite with its own hooks and that `astro:build:done` does not run `closeBundle`; it failed on the workaround code.
