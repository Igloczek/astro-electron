# Trap: Electron's binary comes from an install script

The `electron` npm package is a small wrapper; its install script downloads the real binary (about 100 MB) from GitHub releases. If install scripts do not run (`npm ci --ignore-scripts`, npm 11 without `allowScripts` approval, pnpm defaults) or the download is blocked, `node_modules/electron` exists but launching fails with "Electron failed to install correctly".

The repository's own install uses `npm ci --ignore-scripts`: the root does not need the binary, because unit tests use a fake vite-plugin-electron and never start Electron. The fixture is installed separately in a temporary directory with `allowScripts` approving `electron` and `esbuild`, which is where the binary is downloaded.

Each fixture run downloads the binary for its Electron version (cached under the Electron cache directory afterwards), so the first run of a new version needs network and takes longer.
