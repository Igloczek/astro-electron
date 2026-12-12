# css-what alert blocked on svgo

Dependabot alert #3 (css-what < 8.1.0: GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff) stays open on purpose. It is neither dismissed nor forced with `overrides`.

Chain (as of 2026-12-12): `astro` (devDependency; 7.5.0 pinned, 7.5.1 latest) → `svgo ^4.1.0` → `css-select ^6` → `css-what ^7`. svgo 4.1.0 also depends on `css-what ^7` directly, and no svgo release accepts css-what 8. A lockfile refresh cannot fix it, and that is why Dependabot's security-update runs fail. Overriding css-what to 8.x under css-select 6 would cross a major version neither package supports.

Risk is development-only. svgo parses only this repository's own SVGs during `astro build`, and nothing from it ships in the npm package.

Upstream tracking: https://github.com/svg/svgo/issues/2349 (svgo moving to css-select v7, whose current release accepts css-what 8).

Rule: do not launch threads for this alert. Recheck only when a new svgo or astro release changes the chain: run `npm ls css-what` after the bump, and when css-what resolves to 8.1.0 or later, the alert closes with that dependency update.
