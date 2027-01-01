# AGENTS.md

`astro-electron` is an Astro integration that builds desktop apps with Electron. It wires [vite-plugin-electron](https://github.com/electron-vite/vite-plugin-electron) into Astro, builds `src/electron/main.ts` and `preload.ts` into `dist-electron/`, and rewrites the static build so Electron can load it from `dist/` over `file://`.

**How this repository is run:** the shared OSS autopilot playbook in [`.agent/oss/`](.agent/oss/README.md) (vendored byte for byte, never edited here) sets the rules for issues, comms, releases, closing, security, dependencies, memory, autonomy and the `Chief of staff`. It wins on everything it covers. Project values are in [`.agent/oss.json`](.agent/oss.json); this file holds only what is specific to astro-electron. Facts and past decisions live in `.agent/knowledge/` and `.agent/decisions/` (search them first).

## North star

An Astro site becomes a working Electron desktop app with one integration line. It keeps working across Astro, Electron and `vite-plugin-electron` upgrades, and when it can't, the failure says clearly what is wrong and what to do.

## Scope

- **In:** `astro dev` (starts Electron with `VITE_DEV_SERVER_URL`) and `astro build` (a built page loads with its styles, scripts, `/public` assets and preload script); every Astro and Electron release in the supported ranges.
- **Out:** packaging, signing, installers and auto-update (Electron Forge, electron-builder); server output (`output: "server"`) and adapters; package managers other than npm and Yarn Classic. Reasons: `.agent/decisions/`.
- **Stay a thin layer over vite-plugin-electron:** options are forwarded as they are, and its own defaults apply unless the project sets an option.

## Public API

Everything a user's project writes or depends on; changing any of it goes through the playbook's council ([autonomy](.agent/oss/topics/autonomy.md)), and breaking it is the maintainer's call:

- the integration options and their defaults (`main`, `preload`, `renderer` and what is passed through to `vite-plugin-electron`);
- the `src/electron/main.ts` / `preload.ts` layout and the `dist-electron` output (`main.js`, `preload.mjs`);
- the `/astro-electron` build base with its rewrite to relative paths, and the `/public` path convention;
- the supported ranges: `peerDependencies` `astro >=7.5.7` and `electron >=43.8.4`, `engines.node >=22.23.4` (Astro's own requirement), `dependencies` `vite-plugin-electron ^1.2.0`. Narrowing a range for any reason other than security advisories is the maintainer's decision. Affected ranges a floor cannot exclude (such as Electron 44.0–44.9) are listed in the README and `.agent/knowledge/supported-version-ranges.md`.

## Project map

- `src/integration.js`: the whole integration (plain ES module with JSDoc types, published as is; npm `files` is `src` only).
- `test/unit/`: `node:test` unit tests. `helpers.js` replaces `vite-plugin-electron/simple` with a recording fake (module mocks), so each file runs in its own process.
- `test/fixture/`: a minimal Astro app with `src/electron/main.ts` and `preload.ts`. Its main process loads each page, prints `E2E_PAGE` results and exits.
- `test/fixture-dev/`: files added to the fixture for `astro dev` only (an action, its middleware and the on-demand route actions need; a static build rejects them).
- `test/oldest-supported.json`: the oldest Astro and Electron versions CI tests (the floors of the peer ranges). The newest are `astro` and `electron` pinned in `devDependencies`.
- `scripts/integration.mjs`: packs the package, installs it into a temporary copy of the fixture with the requested versions, runs `astro build` + Electron and `astro dev` + Electron (under `xvfb-run` without a display) and checks the results.
- `scripts/verify`: the single verification entrypoint, used by CI and the publish workflow.
- `scripts/guard [<base-ref>]`: the regression guard before a release: changed `src/` lines must run in the unit tests (node:test coverage), then the fixture on the newest and oldest versions (the real-path tests).
- `RELEASING.md`: release steps and release-notes style. `.github/triage.md`: triage facts. `docs/FAQ.md`: generated from `.agent/oss.json` (`bun .agent/oss/bin/oss_faq.ts`), never edited by hand.
- `.github/workflows/`: `ci.yml` (static checks, the oldest/newest fixture matrix, a Windows build), `codeql.yml`, and `publish.yml` (npm trusted publishing from an `X.Y.Z` tag on `master`).

## Local checks

Requirements: Node.js 26 with npm, and `xvfb-run` on Linux without a display.

```sh
npm ci --ignore-scripts
npm run format                          # oxfmt, including the Astro fixture
scripts/verify                          # everything CI runs: static checks, unit tests, both fixture legs
scripts/verify --static                 # format, lint, typecheck, unit tests
scripts/verify --integration oldest     # one fixture leg (newest by default)
scripts/verify --integration newest --astro 6.4.8 --electron 44.12.2
scripts/guard origin/master             # regression guard (--coverage-only skips the fixture)
```

`ASTRO_VERSION` and `ELECTRON_VERSION` override the versions as well. Both legs run on the current Node.js. An Astro, Electron or `vite-plugin-electron` minor or major gets its changelog read and both legs run against it before a bump merges.

## Working rules specific to this project

- Behaviour that depends on Astro, Electron or vite-plugin-electron needs coverage in the fixture, not only in unit tests: the unit tests use a fake vite-plugin-electron. A red-first test is a unit test in `test/unit/` for the integration's own logic, or a fixture case when the bug lives in the real build or dev flow.
- Type-aware oxlint allows side-effect CSS imports and runner-managed `node:test` calls.
- The fixture runs `astro dev --ignore-lock` so Astro keeps it in the foreground when an AI agent runs it.
- Keep test files independent: no shared temporary paths or global state across files.
- Update `CHANGELOG.md` (`Unreleased`) with every user-visible change, and the README when the public API or setup changes.
- `.agent/oss/` and `docs/FAQ.md` are excluded from oxfmt, oxlint, the typecheck and the npm package; `bun .agent/oss/bin/oss_check.ts --upstream` checks them.
