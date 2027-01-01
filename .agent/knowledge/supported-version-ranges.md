# Supported Astro and Electron ranges, and why they are open-ended

Published peer ranges: `astro >=7.5.7` (since 1.3.0, 2027-01-01; see `2027-01-01-raise-floor-astro-7.5.7.md`), `electron >=43.8.4` (since 1.1.0, 2026-12-12; see `2026-12-12-raise-floors-astro-7.4.14-electron-43.8.4.md`), and `engines.node >=22.23.4` (what Astro requires; Electron 43+ requires `>= 22.12.0`). In 1.2.x the Astro range was `>=7.5.4` (`2026-12-31-raise-floor-astro-7.5.4.md`), in 1.1.x `>=7.4.14`. In 1.0.x they were `astro >=7.4.7`, `electron >=42.11.16` (`2026-12-11-raise-floors-astro-7.4.7-electron-42.11.16.md`). From 0.4.0 to 0.6.x they were `astro >=4.0.0`, `electron >=28.0.0`; before 0.4.0 caret ranges (`^4.0.0`, `^28.0.0`), so every new Astro or Electron major needed a release of this package. Open-ended ranges let users upgrade Astro or Electron without waiting for this package.

The floors are what CI's "oldest" leg tests (`test/oldest-supported.json`: Astro 7.5.7, Electron 43.8.4, on the current Node.js). The "newest" leg uses the `astro` and `electron` pinned in `devDependencies`. A version between the two is assumed to work; when a user reports one that does not, the fixture is run against it with `scripts/verify --integration newest --astro <v> --electron <v>`.

Floors rise to the lowest release with no published advisory, decided by agents and shipped as a minor release (`2026-12-12-security-floor-raises-are-autonomous-minor.md`).

Advisories inside the range that a `>=` floor cannot exclude (as of 2027-01-01; none for Astro): Electron 44.0.0–44.9.x (fixed in 44.10.0; GHSA-296p-m29w-w257, GHSA-5q23-9fhh-mfv4 and older 44.x advisories) and Electron 45.0.x (fixed in 45.1.0). The README "Supported versions" tells users to use the latest patch release of their Electron line.

Users who cannot upgrade stay on an older line: `astro-electron@1.2` for Astro 7.5.4–7.5.6, `astro-electron@1.1` for Astro 7.4.14–7.5.3, `astro-electron@1.0` for Electron 42 or Astro 7.4.7–7.4.13, `astro-electron@0.6` for anything older (README "Upgrading to 1.3", "Upgrading to 1.2", "Upgrading to 1.1" and "Upgrading to 1.0").

`vite-plugin-electron` is a regular dependency (`^1.2.0` since 1.0.0), not a peer: users do not install it themselves.

Reading upstream advisories: some list an open-ended affected range although the fix is far below our floors, so compare the patched versions too. Electron GHSA-vv43-5jgx-7qv8 (`>= 40.0.0-alpha.1`; fixed in 41.10.5 and 42.0.0-beta.2), Astro GHSA-8mv7-9c27-98vc, GHSA-w2vj-39qv-7vh7, GHSA-qcpr-679q-rhm2 and GHSA-cq8c-xv66-36gw. They do not affect the current floors (checked 2027-01-01).

Advisories in packages a project adds itself are outside these ranges: GHSA-wmgq-q7r6-qv7h (2026-12-31) covers only `@astrojs/react` up to 7.1.11 and `@astrojs/react-renderer` up to 0.1.6 (fixed in 7.1.12 and 0.1.7), which the Astro floor cannot enforce.
