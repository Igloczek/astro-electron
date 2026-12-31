# 2026-12-12: Raise the floors to astro >=7.4.14 and electron >=43.8.4 (1.1.0)

Decision (maintainer, 2026-12-12): the peer ranges become `astro >=7.4.14` and `electron >=43.8.4`, shipped as the minor release 1.1.0. `engines.node` stays `>=22.23.4` (Astro 7.4.14 requires the same; Electron 43 and 45 require `>= 22.12.0`), and both fixture legs keep running on the current Node.js. Users who cannot upgrade from Electron 42 or from Astro below 7.4.14 stay on `astro-electron@1.0`.

Why: the 1.0.0 floors (`2026-12-11-raise-floors-astro-7.4.7-electron-42.11.16.md`) were no longer advisory-free. Checked against the upstream repositories' published advisories on 2026-12-12:

- Astro (published 2026-12-02, all medium, affected `<= 7.4.13`, patched in 7.4.14): GHSA-3285-4h5r-3q5x (middleware authorization bypass via double-encoded action names), GHSA-c335-jqf9-8wmc (reflected XSS via data URIs in `/_image`), GHSA-r7x2-725f-h4m9 (XSS via unescaped object values in JSX and MDX). 7.4.14 is the lowest Astro with no known advisory.
- Electron (published 2026-11-30): GHSA-296p-m29w-w257 (medium, ASAR integrity bypass on macOS, affected `< 43.8.4`, no 42.x fix because Electron 42 is end of life) and GHSA-xg9c-2ch6-w8pq (low, Web Serial crash, `< 43.5.1`). 43.8.4 is the lowest Electron with no known advisory.

Not excluded by the floor (a `>=` range cannot): Electron 44.0.0–44.9.x (GHSA-296p-m29w-w257, GHSA-5q23-9fhh-mfv4 high for 44.6–44.9, and older 44.x advisories, fixed in 44.10.0) and 45.0.x (fixed in 45.1.0). The README and `supported-version-ranges.md` tell users to stay on the latest patch of their line.

The 1.0.0 raise had missed the Electron advisories because the sweep read only this repository's Dependabot alerts and `npm audit`; since then the sweep also reads the upstream repositories' published advisories (now the shared playbook's [security](../oss/topics/security.md), "Floor versus advisories").

Why a minor and not a major: the maintainer decided that security-only floor raises ship as minor releases (`2026-12-12-security-floor-raises-are-autonomous-minor.md`). This raise was the last one escalated; it was pending in `Chief of staff` before that rule.

Later finding (2026-12-31): Astro 7.4.14 is no longer advisory-free; 1.2.0 raised the Astro floor, see `2026-12-31-raise-floor-astro-7.5.4.md`. The Electron floor stands.
