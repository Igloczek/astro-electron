# 2025-02-12: Open-ended peer ranges (astro >=4, electron >=28)

Decision: in 0.4.0 the peer ranges changed from `^4.0.0` / `^28.0.0` to `>=4.0.0` / `>=28.0.0`.

Why: the integration uses few Astro and Electron APIs, and caret ranges produced peer-dependency errors on every new major even when nothing broke. Open ranges let users upgrade on their own schedule. The cost is that a new major can break silently, which is why CI tests the newest pinned versions and the daily upstream watch runs the fixture against new releases.

Changing these ranges is a release decision, not a side effect of a fix. A floor raise is pending, see `pending-floor-raise.md`.
