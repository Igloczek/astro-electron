# Supported Astro and Electron ranges, and why they are wide

Published peer ranges: `astro >=4.0.0`, `electron >=28.0.0` (since 0.4.0, 2025-02-12). Before that they were caret ranges (`^4.0.0`, `^28.0.0`), so every new Astro or Electron major needed a release of this package; open-ended ranges let users upgrade Astro or Electron without waiting for this package.

The floors are what CI's "oldest" leg tests (`test/oldest-supported.json`: Astro 4.0.0, Electron 28.0.0, Node.js 22). The "newest" leg uses the `astro` and `electron` pinned in `devDependencies`. A version between the two is assumed to work; when a user reports one that does not, the fixture is run against it with `scripts/verify --integration newest --astro <v> --electron <v>`.

Verified on 2026-12-11 (PR #12): Astro 4.0.0, 4.16.19, 5.18.2, 6.4.8, 7.4.7, 7.5.0 and Electron 28.0.0, 28.3.3, 42.11.16, 45.7.0.

`vite-plugin-electron` is a regular dependency (`^0.29.0`), not a peer: users do not install it themselves.

Raising the floors is pending a maintainer decision, see `pending-floor-raise.md`.
