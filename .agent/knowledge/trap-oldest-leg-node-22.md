# Trap: Electron below 42 cannot install on Node.js 26

Electron's installer before Electron 42 fails to unpack its downloaded binary on Node.js 26. So the oldest fixture leg (Electron 28.0.0) cannot run on the Node.js 26 the repository otherwise uses.

Fix in place: `test/oldest-supported.json` names `"node": "22"`. CI installs Node.js 22 for that leg; locally, `scripts/integration.mjs` fetches `node@22` through `npx` and uses it for every child process when the current Node.js major differs. `E2E_NODE_VERSION` overrides it.

If the floor ever moves to Electron 42 or newer (see `pending-floor-raise.md`), the oldest leg can return to the current Node.js.
