# 2026-12-12: Page links open their .html file; config redirects resolve from the output folder

Decision: in builds, the link pass that turns folder links into `folder/index.html` (see `2026-12-12-folder-links-to-index-html.md`) resolves every same-app link to the file it opens, and the redirect pages of Astro's config `redirects` get their destination resolved from the output folder. Bug fixes, always on, no option; the adversarial council agreed after one revision.

Resolution rule (`localLink` in `src/integration.js`), for `<a>`/`<area>` `href` and the meta refresh URL:

- `x` (last segment not `.`/`..`): the exact file `x`, else `x.html`, else `x/index.html`.
- `x/`: `x/index.html`, else `x.html` with the slash dropped. Astro writes trailing-slash links itself with `trailingSlash: "always"`, also for redirect destinations and i18n, and under `format: "file"` a `blog/index.astro` becomes `blog.html`.
- `.`, `..`, `./`, `../`: only the folder's `index.html`. Mapping them to the parent's `.html` under `format: "file"` is not done.
- Nothing found: unchanged. Exclusions as before (schemes, root-relative, `&` or `\` in the path, `%2F`/`%5C`/`%00`, outside the output, `<base>` pages). A destination path with `&` or `'` (escaped by Astro) is therefore skipped too.

Redirects: Astro writes config redirect destinations without the build base (`url=/nested`), and users cannot add it (dev runs with base `/`). The integration records route patterns with `type: "redirect"` from `astro:routes:resolved` (called more than once in a build; the last call wins; no call means no rewrite) and finds their output files through `astro:build:done`'s `assets`, which is keyed by route pattern. Only in those files, the first meta refresh target, if it starts with a single `/`, is prefixed with the page's relative path to the output folder and resolved with the rule above; it is kept only if it resolves. `<a>`/`<area>` hrefs whose trimmed value equals that target get the same rewrite; other anchors, `<link rel="canonical">`, `<title>` and `<code>` text stay. This also covers a custom `3xx.astro` (`experimental.redirectPage`).

Not covered, deliberately: `Astro.redirect("/x")` in a prerendered page (route type `page`): user-written root-relative paths stay the user's, as in `2026-12-11-rewrite-only-prefixed-paths.md`; the README shows the base-prefixed form. i18n redirects and fallbacks already carry the base and go through the general rule.

Known caveat (Astro's, not ours): under `format: "file"` a section index written as `blog.html` resolves its own relative links (`./post-1`) from `dist/`, as on any static host.

Coverage: `test/unit/page-links.test.js`, `test/unit/redirects.test.js`, and the fixture: config redirects (301 and 302) to a folder and to a single-file page, an extensionless page link, a second build with `build.format: "preserve"` launched in Electron, and a static check that every relative URL in the build output opens a file.
