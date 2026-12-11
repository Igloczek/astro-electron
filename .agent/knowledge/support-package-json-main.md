# Support answer: package.json "main" must point at dist-electron/main.js

Electron starts the file named by the app's `package.json` `main` field. The integration builds `src/electron/main.ts` to `dist-electron/main.js`, so the app needs `"main": "dist-electron/main.js"` (README "Define entry point"). A missing or wrong `main` gives "Cannot find module" or Electron's default welcome window instead of the app.

The preload script is built to `dist-electron/preload.mjs` (ES module), so `main.ts` must reference `preload.mjs`, not `preload.js` or `.ts`, e.g. `url.fileURLToPath(new URL("preload.mjs", import.meta.url))`. A wrong name fails silently: the window loads but the preload bridge is missing.

`dist-electron/` is build output and belongs in `.gitignore`.
