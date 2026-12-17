# Issue triage: astro-electron facts

The procedure, comms, labels' meaning, closing and the comment wording are the shared playbook's
([`.agent/oss/topics/triage.md`](../.agent/oss/topics/triage.md) and the topics it links). This file
adds only what is specific to astro-electron.

- **What it is:** `astro-electron` (npm), an Astro integration that turns an Astro site into an
  Electron desktop app by wiring in `vite-plugin-electron`. It builds `src/electron/main.ts` and
  `src/electron/preload.ts` into `dist-electron/`, starts Electron during `astro dev`, and rewrites
  asset paths in Astro's build output so `dist/` loads from `file://`.
- **Docs:** `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, [`docs/FAQ.md`](../docs/FAQ.md);
  changes in `CHANGELOG.md` (`Unreleased` is merged but not yet released); project facts for agents
  in `AGENTS.md`.
- **Issue forms:** `.github/ISSUE_TEMPLATE/bug.yml` already asks for the versions, where it happens
  and a reproduction; ask only for the fields a reporter left empty or answered vaguely.
- **Releases:** `gh release list -R Igloczek/astro-electron` and `npm view astro-electron versions`
  (a version a user names may not exist). Tags are `X.Y.Z`, no `v`, published to npm `latest`.

## What to ask reporters for

Ask only for what is missing, by name (the full list is the FAQ's
[What to attach](../docs/FAQ.md#what-to-attach-to-a-bug-report)):

- versions of `astro-electron`, `astro`, `electron` and `vite-plugin-electron` (`npm ls astro
  electron vite-plugin-electron astro-electron`), Node.js, the package manager, and the OS;
- the `electron(...)` block from `astro.config.*`, and the Astro `output` / adapter if any;
- the `src/electron/` layout (file names, and `main.ts` / `preload.ts` when relevant) and the
  `package.json` `main` field;
- whether it happens in `astro dev`, `astro build`, running the built app, or only in the packaged
  app (and with which packager);
- the full error output from the terminal and, for a blank window, the Electron DevTools console.

Common configuration mistakes with a documented fix (each has a FAQ entry and a support note in
`.agent/knowledge/`): `package.json` `main` not pointing at `dist-electron/main.js`; a preload path
that does not match the built `preload.mjs`; static assets referenced without the `/public` prefix
the README describes; pnpm, bun or Yarn Berry, which Electron does not handle well (README
"Installation").

## Reproducing

Read the integration source (`src/integration.js`) and run the local checks
(`scripts/verify --static`, or `scripts/verify --integration newest --astro <version> --electron <version>`
to run the Electron fixture in `test/fixture/` with the reporter's versions; `CONTRIBUTING.md` has
the requirements). To try a reporter's integration options or layout, change a temporary copy of
the fixture, never the repository's. A red-first test is a unit test in `test/unit/` for the
integration's own logic, or a fixture case when the bug lives in the real Astro + Electron build or
dev flow (the unit tests use a fake vite-plugin-electron).

## Labels

`bug`, `enhancement`, `question`, `documentation`, `duplicate`, `invalid`, `wontfix`, `triaged`,
`needs-repro` and `awaiting-confirmation`, used as the playbook describes.

## Scope

In scope: the integration itself; Astro, Electron and `vite-plugin-electron` versions in the
supported ranges (`package.json` `peerDependencies` and `dependencies`); `dev` and `build`; asset
and base-path handling in the built app; supporting new Astro or Electron releases. Narrowing a
supported range for any reason other than security advisories is the maintainer's decision: a
request to drop old versions goes to `Chief of staff`.

Out of scope (answer, point to the right project, label `wontfix`): server output
(`output: "server"`) and adapters, since Electron loads a static build; package managers other than
npm and Yarn Classic; packaging, signing, auto-update and installers (Electron Forge,
electron-builder); general Electron app code (IPC, windows, security settings) that the integration
does not touch; bugs that reproduce with plain `vite-plugin-electron` without Astro (point to
`electron-vite/vite-plugin-electron`); Astro bugs that reproduce without this integration (point to
`withastro/astro`). Vulnerability reports go through `SECURITY.md`'s private advisory form.
