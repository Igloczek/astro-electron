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
 * Root-relative paths under the build base or `/public`: the prefix must start
 * a path (not follow a host, a directory or a word) and be followed by the end
 * of that path segment, so `https://example.com/publications` and
 * `/public-ish` stay as they are.
 */
const rootRelativePaths =
  /(?<![\w.~/:%-])\/(?:astro-electron|public)(?=[/\\"'`?#)\]}\s,;&<>]|$)/gm;

/**
 * @param {AstroElectronOptions} [integrationConfig]
 * @returns {import("astro").AstroIntegration}
 */
export default (integrationConfig) => {
  /**
   * vite-plugin-electron's build plugin, run once after Astro's build.
   * @type {any}
   */
  let electronBuild;

  return {
    name: "astro-electron",
    hooks: {
      "astro:config:setup": async ({ config, command, updateConfig }) => {
        if (command === "build") {
          updateConfig({
            base: "/astro-electron",
          });
        }

        /** @type {any[]} */
        const plugins = (
          await vitePluginElectron({
            main: {
              entry: integrationConfig?.main?.entry || "src/electron/main.ts",
              ...withOnstart(integrationConfig?.main?.onstart),
              vite: integrationConfig?.main?.vite || config.vite,
            },
            preload: {
              input:
                integrationConfig?.preload?.input || "src/electron/preload.ts",
              ...withOnstart(integrationConfig?.preload?.onstart),
              vite: integrationConfig?.preload?.vite || config.vite,
            },
            renderer: integrationConfig?.renderer || undefined,
          })
        ).flat();

        // vite-plugin-electron builds the Electron entries from the
        // closeBundle hook of every Vite build it is part of. Astro 6 and
        // newer run several Vite builds; the plugin's placeholder index.html
        // leaks into them and its cleanup fails the build. Keep that plugin
        // out of Astro's builds: hand it Vite's config, then run its
        // closeBundle once from astro:build:done.
        electronBuild = plugins.find(
          (plugin) =>
            plugin?.name === "vite-plugin-electron" && plugin.apply === "build",
        );

        updateConfig({
          vite: {
            // Vite accepts a single prefix string as well as an array.
            envPrefix: ["VITE_", "PUBLIC_"].concat(
              config.vite?.envPrefix ?? [],
            ),
            plugins: [
              ...plugins.filter((plugin) => plugin !== electronBuild),
              electronBuild && {
                name: "astro-electron:build",
                apply: "build",
                /** @type {(...args: any[]) => unknown} */
                config: (...args) => electronBuild.config(...args),
              },
            ],
          },
        });
      },
      /**
       * Astro 5 and newer list each route's output files in `assets`; Astro 4
       * only passes `routes`, which Astro 6 removed.
       * @param {{ dir: URL, assets?: Map<string, URL[]>, routes?: { distURL?: URL | URL[] }[] }} options
       */
      "astro:build:done": async ({ dir, assets, routes }) => {
        // Server-rendered routes have no output file.
        const distURLs = (
          assets
            ? [...assets.values()].flat()
            : (routes ?? []).flatMap((route) => route?.distURL)
        ).filter((url) => url !== undefined);

        await Promise.all(
          distURLs.map(async (url) => {
            const file = await fs.readFile(url, "utf-8");
            const localDir = path.dirname(url.pathname);
            const relativePath = path.relative(localDir, dir.pathname);

            await fs.writeFile(
              url,
              file.replaceAll(rootRelativePaths, relativePath || "."),
            );
          }),
        );

        await electronBuild?.closeBundle();
      },
    },
  };
};
