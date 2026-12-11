import assert from "node:assert/strict";
import { test } from "node:test";
import { loadIntegration, runBuildDone, runSetup } from "./helpers.js";

const { electron, buildHooks } = await loadIntegration();

// vite-plugin-electron 1.x builds the Electron entries from its own build
// plugin, which needs every Vite hook it registers: it decides between ESM and
// CommonJS output for main in configResolved. Holding the plugin back and
// calling its closeBundle by hand (as 0.6.x did for vite-plugin-electron 0.29)
// builds an ESM project's main process as CommonJS, which Electron cannot load.
test("registers vite-plugin-electron's build plugin with Vite as is", async () => {
  const { plugins } = await runSetup(electron(), { command: "build" });
  const build = plugins.find(
    (plugin) => plugin.name === "vite-plugin-electron:prod",
  );
  assert.ok(build, "the build plugin is registered with Vite");
  assert.equal(build.apply, "build");
  assert.equal(build.config, buildHooks.config);
  assert.equal(build.configResolved, buildHooks.configResolved);
  assert.equal(build.closeBundle, buildHooks.closeBundle);
  assert.ok(
    plugins.some((plugin) => plugin.name === "vite-plugin-electron:dev"),
    "the dev-server plugin is registered with Vite",
  );
});

test("leaves the Electron build to Vite's closeBundle, not astro:build:done", async () => {
  buildHooks.closeBundle.mock.resetCalls();
  const integration = electron();
  await runSetup(integration, { command: "build" });
  await runBuildDone(integration, {
    dir: new URL("file:///nonexistent/"),
    assets: new Map(),
  });
  assert.equal(buildHooks.closeBundle.mock.callCount(), 0);
});
