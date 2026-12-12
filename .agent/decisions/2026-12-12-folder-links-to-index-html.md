# 2026-12-12: Folder links in built HTML point at the folder's index.html

Decision: in builds, `astro:build:done` rewrites same-app links that resolve to a folder with an `index.html` in the build output so they point at that file (`./nested/` → `./nested/index.html`, `..` → `../index.html`). It is a bug fix, always on, with no option.

Why: Electron loads the build over `file://`, which serves no `index.html` for a directory, so every folder link was a dead link. Nothing that worked before changes: an explicit `index.html` also works through a custom protocol (`protocol.handle`, `electron-serve`) or an HTTP server. The only visible difference is that `location.pathname` and ClientRouter history entries end in `/index.html`, which the CHANGELOG names. The adversarial council (two rounds) agreed it needs no option.

Scope:

- `href` of `<a>` and `<area>` start tags, and the URL in `<meta http-equiv="refresh">` (Astro's redirect and i18n pages), in route outputs ending in `.html`. Tags are matched with a quote-aware regex and attributes walked in order, so `data-href`, `hreflang` and `href=` inside another value are not touched; the first `href` wins. No HTML parser: it would reformat every page.
- Left alone: values with a scheme, root-relative (`/`, `//`), `#` or `?` only, a `&` or `\` in the path, `%2F`/`%5C`/`%00`, links leaving the output directory, a link without trailing slash when a page with the folder's name (`about.html`) exists, and pages with a `<base>` element. Query and hash are kept byte for byte, and the path keeps its original encoding.
- Not covered, deliberately: `<iframe src>`, `<form action>`, `<link>`, and URLs built in client JS (`navigate()`, `location.href`); the README says so.
- Follow-up, recorded and not built: extensionless page links with `build.format: "file"`/`"preserve"` (`./about` → `about.html`, also `404.html`). The existing same-name stat makes it cheap; ship it as a fix when done.

Coverage: `test/unit/folder-links.test.js`, and the fixture clicks a folder link (with and without `<ClientRouter />`) and follows a meta refresh to a folder in the built app.
