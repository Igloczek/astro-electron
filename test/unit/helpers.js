// Shared helpers for the unit tests. Each test file runs in its own process
// (node --test), so module mocks set up here never leak between files.
import { mock } from "node:test";

/**
 * @typedef {{ name: string, apply?: string, [hook: string]: unknown }} FakePlugin
 */

/**
 * Replaces `vite-plugin-electron/simple` with a fake that records the options
 * it receives and returns plugins shaped like vite-plugin-electron 1.x's (a
 * serve plugin "vite-plugin-electron:dev" and a build plugin
 * "vite-plugin-electron:prod"), then imports the integration.
 */
export async function loadIntegration() {
  /** @type {any[]} */
  const calls = [];
  const buildHooks = {
    config: mock.fn(),
    configResolved: mock.fn(),
    closeBundle: mock.fn(async () => {}),
  };
  mock.module("vite-plugin-electron/simple", {
    exports: {
      default: async (/** @type {any} */ options) => {
        calls.push(options);
        /** @type {FakePlugin[]} */
        const plugins = [
          {
            name: "vite-plugin-electron:dev",
            apply: "serve",
            configureServer() {},
          },
          {
            name: "vite-plugin-electron:prod",
            apply: "build",
            ...buildHooks,
          },
        ];
        if (options.renderer) plugins.push({ name: "fake-renderer" });
        return plugins;
      },
    },
  });
  const { default: electron } = await import("../../src/integration.js");
  return { electron, calls, buildHooks };
}

/**
 * Runs `astro:config:setup` the way Astro does and returns every config
 * update the integration made.
 * @param {any} integration
 * @param {{ command?: string, vite?: any, build?: any }} [options]
 */
export async function runSetup(
  integration,
  { command = "build", vite, build = {} } = {},
) {
  /** @type {any[]} */
  const updates = [];
  await integration.hooks["astro:config:setup"]({
    config: { vite: vite ?? {}, build, root: new URL("file:///project/") },
    command,
    updateConfig: (/** @type {any} */ update) => {
      updates.push(update);
      return update;
    },
  });
  const plugins = updates.flatMap((update) => update.vite?.plugins ?? []);
  return { updates, plugins: await resolvePlugins(plugins) };
}

/**
 * Flattens Vite's `PluginOption` (nested arrays and promises).
 * @param {any} option
 * @returns {Promise<FakePlugin[]>}
 */
async function resolvePlugins(option) {
  const value = await option;
  if (Array.isArray(value))
    return (await Promise.all(value.map(resolvePlugins))).flat();
  return value ? [value] : [];
}

/**
 * Runs `astro:build:done` with the given (version-specific) hook options.
 * @param {any} integration
 * @param {Record<string, unknown>} options
 */
export function runBuildDone(integration, options) {
  return integration.hooks["astro:build:done"](options);
}
