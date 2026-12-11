import fs from "fs/promises";
import path from "path";
import vitePluginElectron from "vite-plugin-electron/simple";

/**
 * @typedef {import("vite-plugin-electron/simple").ElectronSimpleOptions} ElectronSimpleOptions
 * @typedef {object} AstroElectronOptions
 * @property {Partial<ElectronSimpleOptions["main"]>} [main]
 *   Electron main process: `entry` (default `src/electron/main.ts`),
 *   `onstart` and `vite` (default: the project's Vite config).
 * @property {Partial<NonNullable<ElectronSimpleOptions["preload"]>>} [preload]
 *   Preload scripts: `input` (default `src/electron/preload.ts`), `onstart`
 *   and `vite` (default: the project's Vite config).
 * @property {ElectronSimpleOptions["renderer"]} [renderer]
 *   Options for vite-plugin-electron-renderer, which must then be installed.
 */

/**
 * Only passes `onstart` when one is set: vite-plugin-electron spreads these
 * options over its own defaults (the preload default reloads the renderer
 * instead of restarting Electron), so an explicit `undefined` would replace it.
 * @param {ElectronSimpleOptions["main"]["onstart"]} onstart
 */
const withOnstart = (onstart) => (onstart ? { onstart } : {});

/**
 * @param {AstroElectronOptions} [integrationConfig]
 * @returns {import("astro").AstroIntegration}
 */
export default (integrationConfig) => ({
  name: "astro-electron",
  hooks: {
    "astro:config:setup": ({ config, command, updateConfig }) => {
      if (command === "build") {
        updateConfig({
          base: "/astro-electron",
        });
      }

      // Add Vite plugin for Electron
      updateConfig({
        vite: {
          // Vite accepts a single prefix string as well as an array.
          envPrefix: ["VITE_", "PUBLIC_"].concat(config.vite?.envPrefix ?? []),
          plugins: [
            vitePluginElectron({
              main: {
                entry: integrationConfig?.main?.entry || "src/electron/main.ts",
                ...withOnstart(integrationConfig?.main?.onstart),
                vite: integrationConfig?.main?.vite || config.vite,
              },
              preload: {
                input:
                  integrationConfig?.preload?.input ||
                  "src/electron/preload.ts",
                ...withOnstart(integrationConfig?.preload?.onstart),
                vite: integrationConfig?.preload?.vite || config.vite,
              },
              renderer: integrationConfig?.renderer || undefined,
            }),
          ],
        },
      });
    },
    /**
     * Astro 4 and 5 pass `routes`; newer releases only `assets`.
     * @param {{ dir: URL, routes?: { distURL?: URL | URL[] }[] }} options
     */
    "astro:build:done": async ({ dir, routes }) => {
      // Server-rendered routes have no output file.
      const distURLs = (routes ?? [])
        .flatMap((route) => route?.distURL)
        .filter((url) => url !== undefined);

      await Promise.all(
        distURLs.map(async (url) => {
          const file = await fs.readFile(url, "utf-8");
          const localDir = path.dirname(url.pathname);
          const relativePath = path.relative(localDir, dir.pathname);

          await fs.writeFile(
            url,
            file.replaceAll(/\/(astro-electron|public)/g, relativePath || "."),
          );
        }),
      );
    },
  },
});
