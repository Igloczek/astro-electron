# Support answer: static assets need the /public prefix

In a regular Astro site a file in `public/font.woff2` is referenced as `/font.woff2`. In an astro-electron app it must be referenced as `/public/font.woff2` (README "Static assets").

Why: the built site is opened from `dist/` over `file://`, where `/` is the filesystem root. The build sets Astro's base to `/astro-electron` and, in `astro:build:done`, rewrites root-relative paths that start with `/astro-electron` or `/public` to relative paths. Other root-relative paths are left alone (since 0.6.2), so a `/font.woff2` stays broken in the built app while it works in `astro dev`.

Images should go through `astro:assets` (`Image`) instead, which the base rewrite already handles.

The same holds for `Astro.redirect("/x")` in a prerendered page: the redirect page keeps `/x` and points at the filesystem root. Use the base: ``Astro.redirect(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/x/`)`` (`BASE_URL` is `/` in dev and `/astro-electron` in a build). Config `redirects` need nothing: the integration resolves their destination (see `.agent/decisions/2026-12-12-page-links-and-config-redirects.md`).
