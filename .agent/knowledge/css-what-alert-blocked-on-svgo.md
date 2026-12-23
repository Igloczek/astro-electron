# css-what and domutils alerts blocked on svgo

Dependabot alert #3 (css-what < 8.1.0: GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff) stays open on purpose. It is neither dismissed nor forced with `overrides`.

The same hold covers the domutils <= 4.0.2 advisories published on 2026-12-22, all first patched in 4.1.0: GHSA-42h4-gpjh-8xhf and GHSA-67qx-9g9r-35qr (high), GHSA-qx47-vpjg-465w, GHSA-f3vc-4w2g-4762, GHSA-5pwf-qwq7-cwxj and GHSA-pvqx-4ghw-x6gp (medium). `npm audit` reports them through the same chain. Dependabot opened alert #4 (GHSA-qx47-vpjg-465w) for this chain on 2026-12-23; it and any later domutils alert for the chain fall under this note and are not new work.

Chain (as of 2026-12-23): `astro` (devDependency; 7.5.2 pinned, 7.5.3 latest) → `svgo ^4.1.0` (4.1.0 latest) → `css-select ^6` → `css-what ^7` and `domutils ^3.2.2`. svgo 4.1.0 also depends on `css-what ^7` directly, and no svgo release accepts css-what 8 or css-select 7. A lockfile refresh cannot fix either package, and that is why Dependabot's security-update runs fail. Overriding css-what to 8.x or domutils to 4.x under css-select 6 would cross a major version it does not support. `npm audit fix --force` only offers a downgrade to astro 5.

Risk is development-only. svgo parses only this repository's own SVGs during `astro build`, and nothing from it ships in the npm package: `npm audit --omit=dev` finds 0 vulnerabilities.

Upstream tracking: https://github.com/svg/svgo/issues/2349 (svgo moving to css-select 7, which requires `css-what ^8` and `domutils ^4.0.2`, so both patched versions fit) and its open pull request https://github.com/svg/svgo/pull/2357.

Rule: do not launch threads for these alerts or `npm audit` findings. Recheck only when a new svgo or astro release changes the chain: run `npm ls css-what domutils` after the bump. When css-what resolves to 8.1.0 or later and domutils to 4.1.0 or later, the alerts close with that dependency update; if only one does, the hold stays for the other. A path to either package outside this chain, or any finding in `npm audit --omit=dev`, is not covered by this hold.
