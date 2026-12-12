# Trap: Electron below 42 cannot install on Node.js 26

Electron's installer before Electron 42 fails to unpack its downloaded binary on Node.js 26.

Until 0.6.x the oldest fixture leg (Electron 28.0.0) therefore ran on Node.js 22, fetched through `npx` by `scripts/integration.mjs`. Since 1.0.0 the Electron floor is 42 or newer (43.8.4 since 1.1.0), so both legs run on the current Node.js and that path (and `E2E_NODE_VERSION`) was removed.

It still matters when reproducing a report against `astro-electron@0.6` with Electron below 42: run that fixture under Node.js 22, for example by putting `npx --yes --package node@22 node -p process.execPath`'s directory first on `PATH`.
