# Astro 6 removed routes from astro:build:done

Lesson from the 0.6.2 fixes: the integration found the HTML/JS/CSS files to rewrite through the `routes` argument of `astro:build:done`. Astro 6 removed `routes`, so on Astro 6 and 7 nothing was rewritten and built pages lost their CSS, JS and `/public` assets, without any error.

The hook now reads `assets` (a map of route to output files, available since Astro 5) and falls back to `routes` only on Astro 4. Since 1.0.0 (Astro floor 7.4.7, 7.4.14 since 1.1.0) that fallback is unreachable on supported versions and can be removed with its tests. A route without an output file (server-rendered) is skipped.

Why the suite missed it: there was no end-to-end test and no run on a newer Astro. Hook argument shapes change between Astro majors; the Electron fixture on the newest Astro is what catches it.
