# Symlinks in the build output

`astro:build:done` rewrites files in place, so a link in the output could send a write elsewhere on disk. Found in the 2026-12-31 weekly security check, not reported by a user; low severity.

- Astro alone does not reach it: Vite copies the contents of links in `public/`, so `dist/` holds regular files. It takes another integration or script that links into the output before our hook runs.
- `fs.readdir(dir, { recursive: true, withFileTypes: true })` enters linked folders on newer Node.js 26 releases (26.10 to 26.15.1 checked), and files found there report `isFile()`. Node.js 22.23.4, 24.24.0, 25.9.0 and 26.0 to 26.4 do not enter them, so the stylesheet part does not reproduce there; the route output part does not depend on the version. Two links back to the output made it run without a practical end. The hook walks the folders itself and follows no links.
- Route outputs (`assets`) can be links too. The hook compares the real path of every file with the real path of the output folder, skips files outside with a warning, and rewrites a file with several paths once, for its own location. Comparing real paths on both sides keeps an output folder that is itself a link working.
- `realpath` is the JavaScript version from `fs`, not the native one behind `fs/promises`: Vite has a fallback for the native one too, because it fails on some Windows drives.

Not covered: hard links (a write changes every name of the file) and a link swapped in while the hook runs.

Coverage: `test/unit/symlinks.test.js`.
