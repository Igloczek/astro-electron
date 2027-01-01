# 2027-01-01: Raise the Astro floor to >=7.5.7 (1.3.0)

Decision (agents, after a council review, under `2026-12-12-security-floor-raises-are-autonomous-minor.md`): the Astro peer range becomes `>=7.5.7`, shipped as the minor release 1.3.0. `electron >=43.8.4`, `engines.node >=22.23.4` (Astro 7.5.7 requires the same) and `vite-plugin-electron ^1.2.0` stay. Users who cannot upgrade Astro stay on `astro-electron@1.2`.

Why: three medium advisories published on 2026-12-31 cover the 1.2.0 floor (Astro 7.5.4). Where this integration's users are exposed, measured in a scratch app:

- GHSA-j5fq-ph8w-w355 (`<=7.5.4`, fixed in 7.5.5; for `<Code />` in `@astrojs/internal-helpers` 0.14.2): XSS through attribute values inside `<noscript>` and `<iframe>`. Static builds and `astro dev`. Electron runs pages with scripting enabled, which is the condition for `<noscript>`.
- GHSA-9f8w-mgxw-835f (`>=2.3.3 <7.5.5`, fixed in 7.5.5): XSS through attribute values in slots of framework components without `client:*`. Static builds and `astro dev`.
- GHSA-v2f4-925c-4gpg (`<=7.5.6`, fixed in 7.5.7): an action runs although middleware denied the request with a `next()` rewrite. `astro dev` only, and only in a project with an on-demand route: Astro rejects actions in a fully static project (`ActionsWithoutServerOutputError`), and a static build rejects on-demand routes.

7.5.7 is the lowest Astro with no published advisory. 7.5.5 and 7.5.6 are not enough: both have the actions bypass, and 7.5.5 still accepts `@astrojs/internal-helpers` 0.14.1. 7.5.8 has no advisory that would justify it as the floor; the floor follows published advisories and rises again if one covers 7.5.7.

The two XSS fixes are in packages Astro depends on by a caret range (`@astrojs/runtime` 0.1.7, `@astrojs/internal-helpers` 0.14.2), so a fresh install of an older Astro already has them and a lockfile can keep the vulnerable ones. 7.5.6 is the first Astro that requires both. The actions fix is in `astro` itself.

Tests, both in the Electron fixture:

- The index page puts a closing `</noscript>` and a script into an `alt` and into the `title` of `<Code />`, and checks in Electron, built and in dev, that neither script ran. Red on Astro 7.5.4 only with `@astrojs/runtime` held at 0.1.6 and `@astrojs/internal-helpers` at 0.14.1 (npm `overrides` in the fixture's `package.json`).
- The dev leg calls an action that middleware denies with a rewrite, and the same action allowed. Red on Astro 7.5.6 as installed. The action, middleware and on-demand route are in `test/fixture-dev/`, added for `astro dev` only, which therefore runs last.
- GHSA-9f8w-mgxw-835f has no test of its own: it needs a UI framework renderer, which the fixture does not have, and its fix is the same escaping of `<` in attribute values that the first test checks.

Upstream review of 7.5.6 to 7.5.8 (release notes and the published `dist`): changes to `core/build` concern `experimental.incrementalBuild` only; nothing touches `base`, `astro:build:done` or the Vite major (8.4). The `astro` devDependency moved to 7.5.8 in the same change.
