# 2026-12-31: Raise the Astro floor to >=7.5.4 (1.2.0)

Decision (agents, after a council review, under `2026-12-12-security-floor-raises-are-autonomous-minor.md`): the Astro peer range becomes `>=7.5.4`, shipped as the minor release 1.2.0. `electron >=43.8.4`, `engines.node >=22.23.4` (Astro 7.5.4 requires the same) and `vite-plugin-electron ^1.2.0` stay. Users who cannot upgrade Astro stay on `astro-electron@1.1`.

Why: the 1.1.0 floor (Astro 7.4.14) was no longer advisory-free. Checked against the upstream repositories' published advisories on 2026-12-31:

- GHSA-jhmh-4879-hhgp (medium, affected `>=5.15.6 <=7.5.3`, fixed in 7.5.4): code execution in the `astro dev` server through an unescaped `.astro` module ID in the request URL. This integration supports `astro dev`, so its users are exposed to it.
- GHSA-vc6h-vqwg-c3rj (medium, `<=7.5.3`, fixed in 7.5.4) and GHSA-9wjq-c82m-jcjc (low, `<=7.5.3`, fixed in 7.5.4): XSS through JSON objects rendered as elements and through spread props. App code decides the exposure; prerendered pages can be affected by untrusted build-time data.
- GHSA-gpc7-gg9f-5q7r (medium, `>=5.0.6 <=7.5.2`, fixed in 7.5.3): middleware authorization bypass in actions. Actions work only in `astro dev` here.

7.5.4 is the lowest Astro with no known advisory; 7.4.x has no release after 7.4.14. No Electron or vite-plugin-electron advisory affects their floors, and no Astro advisory affects a release above the new floor.

Not the reason for a higher floor: Astro 7.5.5 escapes `<` in attribute values (a closing tag in an attribute of an element inside `<noscript>` or `<iframe>` ended that element early) without an advisory. The floor follows published advisories, so it rises again if one is published for 7.5.4.

What the floor adds: three of the four fixes are in packages Astro depends on by a caret range (`@astrojs/vite-plugin-astro` 0.1.9 and `@astrojs/runtime` 0.1.6), so a fresh install of an older Astro already resolves to them. The floor protects projects whose lockfile keeps the vulnerable ones: 7.5.4 is the first Astro that requires the fixed versions, and it also has the actions fix, which is in `astro` itself.

Test: the fixture's dev leg asks the running dev server for an `.astro` module ID with quotes in it and checks that the ID stays data in the returned module. It fails on Astro 7.4.14 and 7.5.3 only with `@astrojs/vite-plugin-astro` held at 0.1.8 (npm `overrides` in the fixture's `package.json`), and passes with 0.1.9, which every install of 7.5.4 has.

The `astro` devDependency moved to 7.5.5 in the same change: the "newest" leg cannot be older than the floor.

Later finding (2027-01-01): Astro 7.5.4 is no longer advisory-free (the 7.5.5 escaping fix got its advisory on 2026-12-31); 1.3.0 raised the floor, see `2027-01-01-raise-floor-astro-7.5.7.md`.
