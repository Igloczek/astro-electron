import assert from "node:assert/strict";
import { test } from "node:test";
import { loadIntegration, runSetup } from "./helpers.js";

const { electron, calls } = await loadIntegration();

test("is named astro-electron and registers its hooks", () => {
  const integration = electron();
  assert.equal(integration.name, "astro-electron");
  assert.deepEqual(Object.keys(integration.hooks).toSorted(), [
    "astro:build:done",
    "astro:config:setup",
    "astro:routes:resolved",
  ]);
});

test("a build uses the /astro-electron base so pages can be rewritten to relative paths", async () => {
  const { updates } = await runSetup(electron(), { command: "build" });
  assert.deepEqual(
    updates.filter((update) => "base" in update),
    [{ base: "/astro-electron" }],
  );
});

test("the dev server keeps the project's base", async () => {
  const { updates } = await runSetup(electron(), { command: "dev" });
  assert.equal(
    updates.some((update) => "base" in update),
    false,
  );
});

test("exposes VITE_ and PUBLIC_ variables plus the project's own prefixes", async () => {
  const defaults = await runSetup(electron());
  assert.deepEqual(defaults.updates.at(-1).vite.envPrefix, [
    "VITE_",
    "PUBLIC_",
  ]);

  const custom = await runSetup(electron(), {
    vite: { envPrefix: ["APP_", "ELECTRON_"] },
  });
  assert.deepEqual(custom.updates.at(-1).vite.envPrefix, [
    "VITE_",
    "PUBLIC_",
    "APP_",
    "ELECTRON_",
  ]);
});

test("defaults to src/electron/main.ts and src/electron/preload.ts with the project's Vite config", async () => {
  calls.length = 0;
  const vite = { define: { FROM_PROJECT: "1" } };
  await runSetup(electron(), { vite });
  assert.equal(calls.length, 1);
  const [options] = calls;
  assert.equal(options.main.entry, "src/electron/main.ts");
  assert.equal(options.main.vite, vite);
  assert.equal(options.preload.input, "src/electron/preload.ts");
  assert.equal(options.preload.vite, vite);
  assert.equal(options.renderer, undefined);
});

test("forwards custom entries, Vite configs, startup callbacks and renderer options", async () => {
  calls.length = 0;
  const main = {
    entry: "electron/app.ts",
    onstart: () => {},
    vite: { build: { minify: false } },
  };
  const preload = {
    input: { bridge: "electron/bridge.ts" },
    onstart: () => {},
    vite: { build: { sourcemap: true } },
  };
  const renderer = { resolve: {} };
  await runSetup(electron({ main, preload, renderer }));
  const [options] = calls;
  assert.deepEqual(options.main, main);
  assert.deepEqual(options.preload, preload);
  assert.equal(options.renderer, renderer);
});

test("calling the integration without options works", async () => {
  const { plugins } = await runSetup(electron(undefined));
  assert.ok(plugins.length > 0);
});

test("a single envPrefix string is kept as one prefix", async () => {
  const { updates } = await runSetup(electron(), {
    vite: { envPrefix: "APP_" },
  });
  assert.deepEqual(updates.at(-1).vite.envPrefix, ["VITE_", "PUBLIC_", "APP_"]);
});

test("without a custom preload onstart, vite-plugin-electron keeps its reload default", async () => {
  calls.length = 0;
  await runSetup(
    electron({ main: { onstart: () => {} }, preload: { input: "p.ts" } }),
  );
  const [options] = calls;
  // vite-plugin-electron spreads the preload options over its default
  // `onstart` (reload the renderer); an explicit undefined would replace it
  // with a full Electron restart on every preload change.
  assert.equal("onstart" in options.preload, false);
  assert.equal(typeof options.main.onstart, "function");

  calls.length = 0;
  await runSetup(electron());
  assert.equal("onstart" in calls[0].main, false);
  assert.equal("onstart" in calls[0].preload, false);
});
