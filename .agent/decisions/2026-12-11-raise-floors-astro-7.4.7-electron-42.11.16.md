# 2026-12-11: Raise the floors to astro >=7.4.7 and electron >=42.11.16 (1.0.0)

Decision (maintainer, 2026-12-11): the peer ranges become `astro >=7.4.7` and `electron >=42.11.16`, shipped as the major release 1.0.0 together with vite-plugin-electron 1.x. `engines.node` is `>=22.23.4`, which is what Astro 7.4.7 itself requires. Users who cannot upgrade Astro or Electron stay on `astro-electron@0.6`.

Why: every older supported release had known advisories nobody should run.

- Astro: critical RCE through AVIF image optimization, GHSA-26w7-cxv4-gfx2, in every release `< 7.2.8`; XSS GHSA-mh32-jxcr-mh9f in every release `<= 7.4.4`. 7.4.7 was the first release with no known advisory. `astro@4.0.0` alone had 24 advisories.
- Electron: high-severity GHSA-jr5w-w6x2-84p9 in all releases up to 41.x and up to 42.11.15. 42.11.16 and 43+ were clean; Electron itself only maintains 43–45. `electron@28.0.0` had 46 advisories (12 high).

`electron >=42.11.16` was chosen over `>=43` because 42.11.16 is already clean and keeps one more Electron major working.

Why a major: it narrows ranges existing users relied on (Astro 4–7.4.6, Electron 28–42.11.15).

Side effect: with Electron 42 as the floor, the oldest fixture leg runs on the current Node.js (see `trap-oldest-leg-node-22.md`).

Later finding (2026-12-12): neither floor is advisory-free any more. Electron advisories published 2026-11-30 (before this decision) and Astro advisories published 2026-12-02 affect both floors; the floors were raised in 1.1.0, see `2026-12-12-raise-floors-astro-7.4.14-electron-43.8.4.md`.
