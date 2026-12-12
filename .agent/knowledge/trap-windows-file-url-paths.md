# Trap: never build file-system paths from URL.pathname

Astro hands integrations file URLs (`dir`, the `assets` URLs). `url.pathname` is not a file-system path: on Windows it is `/C:/...`, and it keeps percent-encoding (`%20`, `%C3%A9`). Convert with `fileURLToPath(url)` before any `path.*` call, and `pathToFileURL(file)` back.

The opposite direction bites too: a relative path from `path.relative` uses `\` on Windows. Anything written into HTML, CSS or JavaScript is a URL and must use `/` (`urlPath()` in `src/integration.js`). Before the fix the base rewrite wrote `..\../_astro/x.css`; Chromium tolerates `\` in `href`, but inside an inline script string `"..\../x.png"` evaluates to `..../x.png`.

Coverage: `test/unit/windows-paths.test.js` swaps `path` for a variant with `\` separators (skipped on Windows), `build-done.test.js` builds in a path with spaces, `#`, `[]`, `%` and non-ASCII characters, and the CI job "Windows build" runs the unit tests and a fixture build (`scripts/integration.mjs --build-only`, with the static output check) on `windows-latest`. Electron is not launched on Windows.
