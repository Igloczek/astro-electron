# Pending: raising the floor to astro >=7.4.7 / electron >=42.11.16

Status (2026-12-11): **not decided.** Waiting for the maintainer. Until then the published ranges (`astro >=4.0.0`, `electron >=28.0.0`) and `test/oldest-supported.json` stay as they are.

Why it is on the table: the current floors work in the fixture but carry known advisories.

- Astro: critical RCE through AVIF image optimization, GHSA-26w7-cxv4-gfx2, in every release `< 7.2.8`; XSS GHSA-mh32-jxcr-mh9f in every release `<= 7.4.4`. 7.4.7 is the first release with no known advisory. `astro@4.0.0` alone has 24 advisories.
- Electron: high-severity GHSA-jr5w-w6x2-84p9 in all releases up to 41.x and up to 42.11.15. 42.11.16 and 43+ are clean; Electron itself only maintains 43–45. `electron@28.0.0` has 46 advisories (12 high).

Options considered: `astro >=7.4.7` with `electron >=42.11.16` or `>=43`. It narrows ranges existing users rely on, so it needs a major or at least a maintainer call (bucket 3 in `AGENTS.md`).
