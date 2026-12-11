# Supported Astro and Electron ranges, and why they are open-ended

Published peer ranges: `astro >=7.4.7`, `electron >=42.11.16` (since 1.0.0, 2026-12-11; see `2026-12-11-raise-floors-astro-7.4.7-electron-42.11.16.md`), and `engines.node >=22.23.4` (Astro 7.4.7's own requirement). From 0.4.0 to 0.6.x they were `astro >=4.0.0`, `electron >=28.0.0`; before 0.4.0 caret ranges (`^4.0.0`, `^28.0.0`), so every new Astro or Electron major needed a release of this package. Open-ended ranges let users upgrade Astro or Electron without waiting for this package.

The floors are what CI's "oldest" leg tests (`test/oldest-supported.json`: Astro 7.4.7, Electron 42.11.16, on the current Node.js). The "newest" leg uses the `astro` and `electron` pinned in `devDependencies`. A version between the two is assumed to work; when a user reports one that does not, the fixture is run against it with `scripts/verify --integration newest --astro <v> --electron <v>`.

Users on older Astro or Electron stay on `astro-electron@0.6` (README "Upgrading to 1.0").

`vite-plugin-electron` is a regular dependency (`^1.2.0` since 1.0.0), not a peer: users do not install it themselves.
