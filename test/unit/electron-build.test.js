import assert from "node:assert/strict";
import { test } from "node:test";
import { loadIntegration, runBuildDone, runSetup } from "./helpers.js";

const { electron, buildHooks } = await loadIntegration();

// Astro 6+ runs several Vite builds (environments). vite-plugin-electron's
// build plugin then writes a placeholder index.html into the project root that
// the other builds pick up, removes it from the first build's closeBundle and
// fails the build. The Electron build therefore runs once, after Astro's build.
test("keeps vite-plugin-electron's build hooks out of Astro's Vite builds", async () => {
  const { plugins } = await runSetup(electron(), { command: "build" });
  const electronPlugins = plugins.filter(
    (plugin) => plugin.name === "vite-plugin-electron",
  );
  assert.deepEqual(
    electronPlugins.map((plugin) => plugin.apply),
    ["serve"],
    "only the dev-server plugin is registered with Vite",
  );
  const helper = plugins.find(
    (plugin) => plugin.name === "astro-electron:build",
  );
  assert.ok(helper, "a build helper plugin is registered");
  assert.equal(helper.apply, "build");
  assert.equal("configResolved" in helper, false);
  assert.equal("closeBundle" in helper, false);

  // The helper hands Vite's config to vite-plugin-electron (root, envDir,
  // envPrefix and mode of the Electron build come from it).
  const config = { root: "/project" };
  const env = { command: "build", mode: "production" };
  /** @type {any} */ (helper).config(config, env);
  assert.deepEqual(buildHooks.config.mock.calls.at(-1)?.arguments, [
    config,
    env,
  ]);
});

test("builds the Electron entries once, after the Astro build", async () => {
  buildHooks.closeBundle.mock.resetCalls();
  const integration = electron();
  await runSetup(integration, { command: "build" });
  assert.equal(buildHooks.closeBundle.mock.callCount(), 0);
  await runBuildDone(integration, {
    dir: new URL("file:///nonexistent/"),
    assets: new Map(),
  });
  assert.equal(buildHooks.closeBundle.mock.callCount(), 1);
  assert.equal(buildHooks.configResolved.mock.callCount(), 0);
});
