# Astro 6 removed routes from astro:build:done

Lesson from the 0.6.2 fixes: the integration found the HTML/JS/CSS files to rewrite through the `routes` argument of `astro:build:done`. Astro 6 removed `routes`, so on Astro 6 and 7 nothing was rewritten and built pages lost their CSS, JS and `/public` assets, without any error.

The hook now reads only `assets` (a map of route pattern to output files, available since Astro 5). The Astro 4 `routes` fallback stayed until the 2026-12-17 refactor round (PR "refactor: read only assets in astro:build:done") removed it, unreachable since 1.0.0 raised the Astro floor to 7.x; its unit tests were ported to the `assets` shape. Astro (checked on 7.4.14 and 7.5.0) leaves routes without an output file (server-rendered) out of `assets`.

Why the suite missed it: there was no end-to-end test and no run on a newer Astro. Hook argument shapes change between Astro majors; the Electron fixture on the newest Astro is what catches it.
