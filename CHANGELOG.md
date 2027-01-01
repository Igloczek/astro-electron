# Changelog

All notable changes are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/). Versions before 0.6.0 are summarized from the npm releases and the git history.

## Unreleased

## 1.3.0 - 2027-01-01

### Changed

- **Astro 7.5.7 is now the minimum version** (peer range `astro >=7.5.7`, previously `>=7.5.4`), because older releases have known security advisories. Two allow cross-site scripting, in a built app and in `astro dev`, when a page puts untrusted text in an attribute of an element inside `<noscript>` or `<iframe>` (GHSA-j5fq-ph8w-w355) or inside the slot of a UI framework component without a `client:*` directive (GHSA-9f8w-mgxw-835f). The third lets an action run although middleware denied the request with a `next()` rewrite (GHSA-v2f4-925c-4gpg); here it only concerns `astro dev`, because actions don't run in a built app. The minimum Electron version stays 43.8.4. Upgrade both with `npm install astro@^7.5.7 astro-electron@latest`, and rebuild and publish your app again if its pages use untrusted text in this way. Projects that cannot upgrade yet can stay on `npm install astro-electron@1.2`, where these advisories still apply.

## 1.2.1 - 2026-12-31

### Fixed

- **`astro build` no longer changes files outside the build output.** When another integration or script had put a symbolic link into the output folder, a stylesheet or page it led to elsewhere on disk was rewritten in place. Such files are now left alone, with a warning for pages, and links that lead back into the output no longer make the build hang on recent Node.js 26 releases. Builds without links in the output are unchanged.

## 1.2.0 - 2026-12-31

### Changed

- **Astro 7.5.4 is now the minimum version** (peer range `astro >=7.5.4`, previously `>=7.4.14`), because older releases have known security advisories: code execution on your computer through a crafted request to a running `astro dev` server (GHSA-jhmh-4879-hhgp), cross-site scripting (GHSA-vc6h-vqwg-c3rj, GHSA-9wjq-c82m-jcjc) and an authorization bypass in actions middleware (GHSA-gpc7-gg9f-5q7r). The minimum Electron version stays 43.8.4. Upgrade both with `npm install astro@^7.5.4 astro-electron@latest`, and rebuild and publish your app again if its pages render data you don't control. Projects that cannot upgrade yet can stay on `npm install astro-electron@1.1`, where these advisories still apply.

## 1.1.4 - 2026-12-23

### Fixed

- **Binary files from endpoints are no longer corrupted by `astro build`.** A prerendered endpoint that returns binary data, such as an Open Graph image, a font, a PDF or a zip file (`src/pages/og.png.ts`), was written back as text, which broke the file. Files that are not UTF-8 text, or that contain NUL bytes, as these formats normally do, now stay byte-identical. A binary file that is pure UTF-8 text without NUL bytes, such as an ASCII-only PDF, still counts as text: matching `/public/` and `/astro-electron/` paths in it are rewritten. Paths in text output (HTML, CSS, JSON, XML, JavaScript and any other UTF-8 file) are rewritten as before, and in HTML, CSS and other common text file types that are not UTF-8, the other characters are now kept.

## 1.1.3 - 2026-12-12

### Fixed

- **Links to pages built as files open in a built app.** With `build.format: "file"` or `"preserve"`, a link such as `href="about"` or `href="/astro-electron/about"` (and `about/` with `trailingSlash: "always"`) failed because `file://` does not add `.html`. Links in `<a>`, `<area>` and redirect pages that point at a page written as `about.html` now point at that file, keeping their query and hash, and `location.pathname` after following them ends in `.html`. A file with the exact name wins, then the page, then a folder's `index.html`. Links that open nothing in the build output are unchanged.
- **Redirects from the Astro config work in a built app.** Astro writes the destination of `redirects` without the build base (`url=/nested`), which pointed at the filesystem root. In the redirect pages Astro generates for them, the destination now points at the page in the build output (`../nested/index.html`). Redirects to other sites, destinations that are not in the build output, and `Astro.redirect()` calls in your pages are unchanged.
- **Paths in built pages use `/` on Windows.** The relative paths written into pages and stylesheets used `\` on Windows, which broke paths inside inline scripts (`"..\../x.png"`). They now always use `/`.

## 1.1.2 - 2026-12-12

### Fixed

- **Links to folders open in a built app.** A link such as `href="nested/"` or `href="/astro-electron/nested/"`, and a `<meta http-equiv="refresh">` redirect to a folder, failed because `file://` does not serve a folder's `index.html`. Links in `<a>`, `<area>` and redirect pages of the built HTML that point at a folder with an `index.html` now point at that file, keeping their query and hash. Their URLs, and `location.pathname` after following them, now end in `/index.html`. Links to other sites, `mailto:`, anchors and `build.format: "file"` page links are unchanged.
- **Asset URLs in client scripts load in a built app.** An asset imported in a client `<script>` (`import url from "./photo.png?url"`, an image imported from `src`, a web worker) or the CSS of a dynamic `import()` pointed at the filesystem root when the script was emitted as its own file. Vite now resolves these URLs relative to the script. Scripts that resolve URLs this way are no longer inlined into the page. In client code, such URLs are now absolute `file://` URLs (`picture.src` was `/astro-electron/_astro/...`). This does not apply when the project sets `build.assetsPrefix`, its own `vite.experimental.renderBuiltUrl` or `vite.build.chunkImportMap`. With Astro's `experimental.incrementalBuild`, rebuild with `--force` after changing `vite.build.assetsInlineLimit`.

## 1.1.1 - 2026-12-12

### Fixed

- **Files referenced from stylesheets load in a built app.** When Astro emits a stylesheet as a file (any stylesheet over 4 kB, or with `build.inlineStylesheets: "never"`), a `url()` in it, such as a background image or a font imported from `src`, kept its `/astro-electron/_astro/...` path and pointed at the filesystem root. Every `.css` file in the build output is now rewritten relative to its own location, as pages are.

## 1.1.0 - 2026-12-12

### Changed

- **Astro 7.4.14 and Electron 43.8.4 are now the minimum versions** (peer ranges `astro >=7.4.14` and `electron >=43.8.4`, previously `>=7.4.7` and `>=42.11.16`), because older releases have known security advisories: Astro up to 7.4.13 (GHSA-3285-4h5r-3q5x, GHSA-c335-jqf9-8wmc, GHSA-r7x2-725f-h4m9) and Electron below 43.8.4 (GHSA-296p-m29w-w257, GHSA-xg9c-2ch6-w8pq). Electron 42 has no fixed release. Projects that cannot upgrade yet can stay on `npm install astro-electron@1.0`. Electron 44.0–44.9 and 45.0 also have advisories (GHSA-296p-m29w-w257, GHSA-5q23-9fhh-mfv4) that a minimum version can't exclude: use the latest patch release of your Electron line.

## 1.0.0 - 2026-12-11

### Breaking

- **Astro 7.4.7 and Electron 42.11.16 are now the minimum versions** (peer ranges `astro >=7.4.7` and `electron >=42.11.16`, previously `>=4.0.0` and `>=28.0.0`). Older Astro and Electron releases have known security advisories. Projects that cannot upgrade yet can stay on `npm install astro-electron@0.6`. Node.js 22.23.4 or newer is required, as for Astro 7.4.7.

### Changed

- **vite-plugin-electron 1.x** (`^1.2.0`, previously `^0.29.0`). The integration options stay the same and are still forwarded to it as they are. Its build step now runs inside Astro's Vite build again, as vite-plugin-electron does by default, instead of once after Astro's build.

## 0.6.2 - 2026-12-11

### Fixed

- **`astro build` works on Astro 6 and 7.** vite-plugin-electron's build step wrote a placeholder `index.html` into the project root during one of Astro's Vite builds; the other builds picked it up and its cleanup failed with `ENOENT`, so every build crashed. The Electron main and preload scripts are now built into `dist-electron` once, after Astro's build.
- **Built pages load their styles, scripts and `/public` assets on Astro 6 and 7.** Astro 6 removed `routes` from `astro:build:done`, so the `/astro-electron` and `/public` paths were no longer rewritten to relative paths. The output files are now read from `assets` (Astro 5 and newer), with `routes` as the Astro 4 fallback.
- **Only paths that start with `/astro-electron` or `/public` are rewritten.** Any other occurrence was replaced too, so text and links such as `https://example.com/publications` became `https://example.com.ations`.
- **Changing a preload script reloads the window again in `astro dev`**, as vite-plugin-electron does by default, instead of restarting Electron. 0.6.0 replaced that default whenever `preload.onstart` was not set.
- **A single `vite.envPrefix` string stays one prefix.** `envPrefix: "APP_"` was split into the prefixes `A`, `P` and `_`, which exposed every environment variable starting with those letters to `import.meta.env`.
- **Server-rendered routes no longer fail the build.** A route without an output file made `astro:build:done` throw.

## 0.6.1 - 2026-11-13

### Changed

- Added the `tooling`, `electron` and `desktop` keywords so the [Astro integrations library](https://astro.build/integrations/) lists the package under Utilities (#11).

## 0.6.0 - 2026-09-22

### Added

- `main.onstart` and `preload.onstart` are forwarded to vite-plugin-electron for custom startup and reload handling.

## 0.5.0 - 2025-03-05

### Added

- Astro 5 support: `astro:build:done` handles routes with several output files.

## 0.4.0 - 2025-02-12

### Changed

- Peer ranges widened to `astro >=4.0.0` and `electron >=28.0.0`; vite-plugin-electron `^0.29.0`.
- Both `VITE_` and `PUBLIC_` environment variables are exposed in `import.meta.env`, together with the project's own `vite.envPrefix`.
- The Electron build uses the project's Vite config by default.

## 0.3.0 - 2024-02-21

### Added

- Production builds rewrite asset and page paths so Electron can load the site from `dist/` over `file://`, for every route and for `/public` assets.
- `main`, `preload` and `renderer` options.

## 0.1.0 - 2024-01-23

- First release: an Astro integration that wires Electron in through vite-plugin-electron.
