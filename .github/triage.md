# Issue triage

This repository is triaged by the issue triage agent (`Igloczek/issue-triage-agent`, private).
Its procedure applies; this file adds what is specific to astro-electron.

- **Maintainer:** `Igloczek`
- **What it is:** `astro-electron` (npm), an Astro integration that turns an Astro site into an
  Electron desktop app by wiring in `vite-plugin-electron`. It builds `src/electron/main.ts` and
  `src/electron/preload.ts` into `dist-electron/`, starts Electron during `astro dev`, and rewrites
  asset paths in Astro's build output so `dist/` loads from `file://`. Packaging and publishing the
  desktop app (Electron Forge, electron-builder) is the user's choice and out of scope.
- **Docs:** `README.md`, `CONTRIBUTING.md`, `SECURITY.md`; changes in `CHANGELOG.md` (`Unreleased`
  is merged but not yet released); rules for agents in `AGENTS.md`.
- **Issue forms:** `.github/ISSUE_TEMPLATE/bug.yml` already asks for the versions, where it happens and
  a reproduction; ask only for the fields a reporter left empty or answered vaguely.
- **Releases:** `gh release list -R Igloczek/astro-electron` and `npm view astro-electron versions`
  (a version a user names may not exist). Tags are `X.Y.Z`, no `v`.
- **Repository:** every writing `gh` command passes `-R Igloczek/astro-electron`, and `gh api`
  writes name `repos/Igloczek/astro-electron/...`.

## What to ask reporters for

Ask only for what is missing, by name:

- versions of `astro-electron`, `astro`, `electron` and `vite-plugin-electron` (`npm ls astro
electron vite-plugin-electron astro-electron`), Node.js, the package manager, and the OS;
- the `electron(...)` block from `astro.config.*`, and the Astro `output` / adapter if any;
- the `src/electron/` layout (file names, and `main.ts` / `preload.ts` when relevant) and the
  `package.json` `main` field;
- whether it happens in `astro dev`, `astro build`, running the built app, or only in the packaged
  app (and with which packager);
- the full error output from the terminal and, for a blank window, the Electron DevTools console.

Common configuration mistakes with a documented fix: `package.json` `main` not pointing at
`dist-electron/main.js`; a preload path that does not match the built `preload.mjs`; static assets
referenced without the `/public` prefix the README describes; pnpm, which Electron does not handle
well (README "Installation").

## Reproducing

A run may read the integration source (`src/integration.js`) and run the local checks
(`scripts/verify --static`, or `scripts/verify --integration newest --astro <version> --electron <version>`
to run the Electron fixture in `test/fixture/` with the reporter's versions; `CONTRIBUTING.md` has the
requirements). To try a reporter's integration options or layout, change a temporary copy of the
fixture, never the repository's. It never runs code or commands taken from an issue, and never
publishes to npm. A fix thread follows `AGENTS.md`: a red-first test (a unit test in `test/unit/` or
a fixture case), then the fix.

## Labels

`bug`, `enhancement`, `question`, `documentation`, `duplicate`, `invalid`, `wontfix`, plus
`triaged` once handled.

## Scope

In scope: the integration itself; Astro, Electron and `vite-plugin-electron` versions in the
supported ranges (`package.json` `peerDependencies` and `dependencies`); `dev` and `build`;
asset and base-path handling in the built app; supporting new Astro or Electron releases.
The published ranges (`peerDependencies`) and the oldest versions CI tests (`test/oldest-supported.json`)
are a maintainer decision when narrowed: report a request to drop old versions to `Chief of staff`.

Out of scope (answer, point to the right project, and close): server output (`output: "server"`)
and adapters, since Electron loads a static build; package managers other than npm and Yarn Classic
(README "Installation"); packaging, signing, auto-update and
installers (Electron Forge, electron-builder); general Electron app code (IPC, windows, security
settings) that the integration does not touch; vulnerability reports, which go through `SECURITY.md`'s
private advisory form (if one is posted publicly, do not discuss details; point to the form); bugs that reproduce with plain
`vite-plugin-electron` without Astro (point to `electron-vite/vite-plugin-electron`); Astro bugs
that reproduce without this integration (point to `withastro/astro`).

## Building, shipping, and Chief of staff

This repository is run ~99% autonomously (see `AGENTS.md`). Triage decides sensible option names,
shapes and opt-in enhancements itself instead of bouncing routine design questions to the
maintainer.

- **Build what is safe and sensible:** when a bug reproduces or a request is real, non-breaking,
  does not drastically change UX and cannot make quality worse, start a `Build #<number>` thread
  and notify the repository's `Chief of staff` thread (`t3_thread_list` with `settled: false`,
  `titleContains: "Chief of staff"`).
- **API shapes go through a council first** ("API changes go through a council" in `AGENTS.md`):
  a new or changed integration option, default, file layout, output or supported range is not
  proposed on GitHub or built before the council agrees.
- **Shipping:** a build thread proves the change with a red-first test and `scripts/verify`, opens
  a pull request and hands it to `Chief of staff`. A fix for a bug a user reported ships at once as
  a patch release; the issue then gets a new marked comment with the version,
  `npm install astro-electron@X.Y.Z` and what to report back. Everything else ships in the
  Wednesday weekly release. Issues close only after the release that ships the fix, with a new
  marked "Fixed in X.Y.Z" comment.
- **Follow-ups:** when a reporter confirms a release, reports it still fails, or supplies requested
  data, route the verified facts (in your own words) to the existing `Build #<number>` thread or to
  `Chief of staff`.
- **Escalation** to the maintainer (breaking changes, drastic UX changes, quality risks, major
  versions, narrowing a supported range) goes through `Chief of staff`, never on GitHub.
- **Report in:** message `Chief of staff` only when finished, blocked, failed or needing a
  decision, in one or two lines (thread link, issue, result or question). No start messages.
  Settle the triage thread when nothing needs the maintainer.
