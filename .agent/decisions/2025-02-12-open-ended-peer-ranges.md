# 2025-02-12: Open-ended peer ranges (astro >=4, electron >=28)

Decision: in 0.4.0 the peer ranges changed from `^4.0.0` / `^28.0.0` to `>=4.0.0` / `>=28.0.0`.

Why: the integration uses few Astro and Electron APIs, and caret ranges produced peer-dependency errors on every new major even when nothing broke. Open ranges let users upgrade on their own schedule. The cost is that a new major can break silently, which is why CI tests the newest pinned versions and the daily upstream watch runs the fixture against new releases.

Changing these ranges is a release decision, not a side effect of a fix. The floors were raised to `astro >=7.4.7` / `electron >=42.11.16` in 1.0.0 (`2026-12-11-raise-floors-astro-7.4.7-electron-42.11.16.md`), to `astro >=7.4.14` / `electron >=43.8.4` in 1.1.0 (`2026-12-12-raise-floors-astro-7.4.14-electron-43.8.4.md`), to `astro >=7.5.4` in 1.2.0 (`2026-12-31-raise-floor-astro-7.5.4.md`) and to `astro >=7.5.7` in 1.3.0 (`2027-01-01-raise-floor-astro-7.5.7.md`); the ranges stay open-ended. Security-only floor raises are decided by agents (`2026-12-12-security-floor-raises-are-autonomous-minor.md`).
