# Contributing

Requirements: Node.js 26 with npm. On Linux without a display, `xvfb-run` (package `xvfb`) runs Electron headless.

```sh
npm ci --ignore-scripts
npm run format                        # write with oxfmt, including .astro files
npm run format:check                  # check without writing
scripts/verify                        # everything CI runs
scripts/verify --static               # quick loop: format, lint, typecheck, unit tests
scripts/verify --integration oldest   # the Electron fixture with the oldest supported versions
```

The static checks run oxfmt and type-aware oxlint with warnings denied, then run TypeScript separately with `tsc --noEmit` and execute the unit tests.

The fixture packs the package, installs it with Astro and Electron into a temporary app, runs `astro build` and `astro dev`, and checks that every page loads in Electron. `scripts/verify --integration newest --astro <version> --electron <version>` tries other versions.

Keep changes focused and add a test for behaviour changes: a failing test first for bug fixes. Changes to the integration options, the `src/electron` layout, the `dist-electron` output or the supported Astro and Electron versions are public API changes; update the README and `CHANGELOG.md` with them.

By participating, you agree to follow the [Contributor Covenant](https://www.contributor-covenant.org/version/2/1/code_of_conduct/).
