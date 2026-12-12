# Pending: raise the floors to astro >=7.4.14 and electron >=43.8.4

Status: awaiting the maintainer, asked 2026-12-12 in `Chief of staff`. Sweeps must not re-escalate this; update this note only when the facts change (a new advisory against a supported release, or a new patched version), and turn it into a decision once the maintainer answers.

The 1.0.0 floors (`astro >=7.4.7`, `electron >=42.11.16`, see `2026-12-11-raise-floors-astro-7.4.7-electron-42.11.16.md`) include releases with published upstream advisories. The Electron advisories were already published on 2026-11-30, before 1.0.0; they were missed because the sweep read only this repository's Dependabot alerts and `npm audit`, not the upstream repositories' own advisories (`gh api "repos/<repo>/security-advisories?state=published&sort=published"`).

## Astro (withastro/astro, published 2026-12-02, all medium)

Affected `astro <= 7.4.13`, patched in 7.4.14:

- GHSA-3285-4h5r-3q5x: authorization bypass in middleware via double-encoded action names.
- GHSA-c335-jqf9-8wmc: reflected XSS via data URIs in the `/_image` endpoint.
- GHSA-r7x2-725f-h4m9: XSS via unescaped object values in JSX and MDX elements.

The lowest Astro with no known advisory is 7.4.14.

## Electron (electron/electron, published 2026-11-30)

- GHSA-296p-m29w-w257 (medium, ASAR integrity bypass on macOS): affected `< 43.8.4`, `44.0.0-alpha.1 – < 44.10.0`, `45.0.0-alpha.1 – < 45.1.0`. There is no 42.x fix: Electron 42 is end of life.
- GHSA-xg9c-2ch6-w8pq (low, Web Serial crash): affected `< 43.5.1`, `44.0.0-alpha.1 – < 44.1.1`, `45.0.0-alpha.1 – < 45.0.0-alpha.3`.
- GHSA-5q23-9fhh-mfv4 (high, `protocol.registerSource` cross-origin reads): affected `44.6.0 – < 44.10.0` and `45.0.0-alpha.14 – < 45.1.0`.

The lowest Electron with no known advisory is 43.8.4. Current lines (2026-12-12): 43.9.2, 44.12.2, 45.7.0. A plain `>=` floor cannot exclude the affected ranges above it (Electron 44.0–44.9, 45.0); those are documented, not encoded in the range.

`vite-plugin-electron` (electron-vite/vite-plugin-electron) has no published advisories.

## Options

1. Raise both floors (`astro >=7.4.14`, `electron >=43.8.4`) in a minor release.
2. Raise both floors in a major release (2.0.0), as 1.0.0 did for the last raise.
3. Raise only the Astro floor; keep `electron >=42.11.16` because Electron 42 has no fixed release and the advisory is macOS-only.

Any of them narrows a range users rely on, so it is the maintainer's decision. Raising a floor also means updating `peerDependencies`, `test/oldest-supported.json`, `supported-version-ranges.md` and the README.
