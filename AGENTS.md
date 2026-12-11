# AGENTS.md

`astro-electron` is an Astro integration that builds desktop apps with Electron. It wires [vite-plugin-electron](https://github.com/electron-vite/vite-plugin-electron) into Astro, builds `src/electron/main.ts` and `preload.ts` into `dist-electron/`, and rewrites the static build so Electron can load it from `dist/` over `file://`.

## What matters

- **`astro dev` and `astro build` work with Electron, with no extra setup** beyond the README: the dev server starts Electron with `VITE_DEV_SERVER_URL`, and a built page loads with its styles, scripts, `/public` assets and preload script.
- **Every supported Astro and Electron release works.** The published peer ranges are `astro >=4.0.0` and `electron >=28.0.0`. CI runs the Electron fixture with the oldest (`test/oldest-supported.json`) and the newest (`astro` and `electron` pinned in `devDependencies`) versions. Changing the published ranges is a release decision, not a side effect of a fix.
- **The public API stays stable:** the integration options and their defaults, the `src/electron/main.ts` / `preload.ts` layout, the `dist-electron` output, the `/astro-electron` build base with its rewrite to relative paths, and the `/public` path convention. Changing any of them is a breaking change.
- **Stay a thin layer over vite-plugin-electron.** Options are forwarded as they are; vite-plugin-electron's own defaults apply unless the project sets an option.

## What doesn't matter

- Packaging, signing, installers and auto-update. That is Electron Forge's or electron-builder's job.
- Server output (`output: "server"`) and adapters. Electron loads a static build.
- Package managers other than npm and Yarn Classic. Electron's install does not work reliably with them.

## Project map

- `src/integration.js`: the whole integration (plain ES module with JSDoc types, published as is).
- `test/unit/`: `node:test` unit tests. `helpers.js` replaces `vite-plugin-electron/simple` with a recording fake (module mocks), so each file runs in its own process.
- `test/fixture/`: a minimal Astro app with `src/electron/main.ts` and `preload.ts`. Its main process loads each page, prints `E2E_PAGE` results and exits.
- `test/oldest-supported.json`: the oldest Astro and Electron versions CI tests, and the Node.js major they run on.
- `scripts/integration.mjs`: packs the package, installs it into a temporary copy of the fixture with the requested versions, runs `astro build` + Electron and `astro dev` + Electron (under `xvfb-run` without a display) and checks the results.
- `scripts/verify`: the single verification entrypoint, used by CI and the publish workflow.
- `.github/workflows/`: `ci.yml` (static checks plus the oldest/newest fixture matrix), `codeql.yml`, and `publish.yml` (npm trusted publishing from an `X.Y.Z` tag).

## Local checks

Requirements: Node.js 26 with npm, and `xvfb-run` on Linux without a display.

```sh
npm ci --ignore-scripts
scripts/verify                          # everything CI runs: static checks, unit tests, both fixture legs
scripts/verify --static                 # format, lint, typecheck, unit tests
scripts/verify --integration oldest     # one fixture leg (newest by default)
scripts/verify --integration newest --astro 6.4.8 --electron 44.12.2
```

`ASTRO_VERSION`, `ELECTRON_VERSION` and `E2E_NODE_VERSION` override the versions as well. The oldest leg runs on the Node.js major named in `test/oldest-supported.json` (Electron's installer before Electron 42 cannot unpack its binary on Node.js 26); the script fetches that Node.js through `npx` when the current one differs.

Every push must be green locally first: run the full `scripts/verify` on the exact commit you push, with a clean working tree. Don't use CI as a test loop.

## Working rules

- Code changes go through a PR. Fix a bug by adding a failing test first, then the fix.
- Behaviour that depends on Astro, Electron or vite-plugin-electron needs coverage in the fixture, not only in unit tests: the unit tests use a fake vite-plugin-electron.
- Keep test files independent: no shared temporary paths or global state across files.
- Update `CHANGELOG.md` (`Unreleased`) with every user-visible change, and the README when the public API or setup changes.
- Releases are tagged `X.Y.Z` without a `v` prefix, matching `package.json`'s version.
