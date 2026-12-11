# Support answer: pnpm, bun and other package managers

Electron's npm package downloads its binary in an install script and expects a flat `node_modules`. It is only reliable with npm and Yarn Classic. With pnpm (strict, symlinked layout, scripts blocked by default), bun or Yarn Berry PnP, users typically get "Electron failed to install correctly" or a missing binary.

The README says so under Installation, and this is out of scope: the answer is to use npm (or Yarn Classic), not a workaround in the integration. Since npm 11, a project may need `allowScripts` in `package.json` to let Electron's installer run (the test fixture sets `"allowScripts": { "electron": true, "esbuild": true }`).
