# 2026-12-11: Rewrite only paths that start with /astro-electron or /public

Decision: the build-output rewrite touches only root-relative paths whose first segment is `astro-electron` or `public`, turning them into paths relative to the page.

Why: the earlier version replaced every occurrence of `/public` and `/astro-electron` anywhere in a file, so text and links were corrupted (`https://example.com/publications` became `https://example.com.ations`). Matching the whole first path segment keeps the `/public` convention working without touching anything else. See `support-public-prefix.md` for what users need to do.
