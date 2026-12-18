# 2026-12-17: oxfmt and type-aware oxlint, no build step

Decision ([#49](https://github.com/Igloczek/astro-electron/pull/49)): Prettier 3.10.2 was replaced by a pinned oxfmt, keeping 80 columns, package key order and the existing exclusions. oxlint runs with `--type-aware --deny-warnings` on the correctness and suspicious categories, with the TypeScript, import, Unicorn, Node, Promise and OXC plugins (`.oxlintrc.json`). TypeScript still runs on its own with `tsc --noEmit`. All of it goes through `scripts/verify --static`.

The package keeps no build step on purpose. It ships the JSDoc ES module `src/integration.js` as is. Transforming, bundling or minifying it, or emitting isolated declarations, would add a build step or a new artifact and change the distributed source. `npm pack` contents and the manifest fields were compared before and after the switch and are unchanged.

Quirks:

- oxlint-tsgolint (the type-aware backend) works with the project's checked JavaScript; no TypeScript sources are needed.
- CSS side-effect imports are allowed (`import/no-unassigned-import`), and `node:test` registrations in `test/unit/` are allowed by `typescript/no-floating-promises`, since the runner awaits them.
- `unicorn/require-post-message-target-origin` is disabled inline in the fixture worker: a dedicated worker's `postMessage` has no `targetOrigin` argument, so the finding does not apply.

Why: one fast, pinned toolchain for formatting and lint, while the published package stays the readable source users get today.
