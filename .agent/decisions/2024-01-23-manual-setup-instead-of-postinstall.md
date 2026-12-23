# 2024-01-23: Setup is documented, not done by a postinstall script

Decision: the package does not create `src/electron/main.ts`, `preload.ts` or the `package.json` `main` field for the user. The README's "Setup" section lists the steps instead.

Why: the first versions (up to 0.1.7) shipped a postinstall script that created template `main.ts` / `preload.ts` files in the project. Five releases in a row (0.1.3–0.1.7) tried to fix it (ESM vs CJS, sync rewrite) and it still did not work reliably, so 0.1.8 replaced it with installation instructions. Install scripts are also skipped by some setups (`--ignore-scripts`, pnpm defaults), so documented steps are the dependable path.

Consequence: installing the package sets nothing up. The README's "Automatic setup of the Electron environment during package installation" feature bullet, left over from those versions, was removed on 2026-12-23.
