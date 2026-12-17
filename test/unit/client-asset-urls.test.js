// Asset URLs in client JavaScript: chunks are not rewritten after the build,
// so Vite must emit URLs relative to the chunk instead of the build base.
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadIntegration, runSetup } from "./helpers.js";

const { electron, calls } = await loadIntegration();

/**
 * The Vite options the integration set in a build.
 * @param {Parameters<typeof runSetup>[1]} [options]
 */
async function viteConfig(options) {
  const { updates } = await runSetup(electron(), options);
  /** @type {any} */
  const vite = Object.assign({}, ...updates.map((update) => update.vite ?? {}));
  return vite;
}

const js = Buffer.from(`var e=new URL("a.png",import.meta.url).href;`);
const plainJs = Buffer.from(`document.body.dataset.ok="1";`);

test("client JavaScript resolves built assets relative to its own file", async () => {
  const { renderBuiltUrl } = (await viteConfig()).experimental;
  const context = { hostId: "_astro/page.js", type: "asset" };
  assert.deepEqual(
    renderBuiltUrl("_astro/a.png", { ...context, hostType: "js", ssr: false }),
    { relative: true },
  );
  // Prerendered pages and server code keep the base: their HTML is rewritten.
  assert.equal(
    renderBuiltUrl("_astro/a.png", { ...context, hostType: "js", ssr: true }),
    undefined,
  );
  // HTML and CSS keep the base and are rewritten after the build.
  for (const hostType of ["css", "html"]) {
    assert.equal(
      renderBuiltUrl("_astro/a.png", { ...context, hostType, ssr: false }),
      undefined,
    );
  }
});

test("scripts that resolve URLs from import.meta.url are not inlined into pages", async () => {
  const { assetsInlineLimit } = (await viteConfig()).build;
  assert.equal(assetsInlineLimit("_astro/page.js", js), false);
  assert.equal(assetsInlineLimit("_astro/page.mjs", js), false);
  // Everything else keeps Vite's and Astro's default limit.
  assert.equal(assetsInlineLimit("_astro/page.js", plainJs), undefined);
  assert.equal(assetsInlineLimit("_astro/a.png", js), undefined);
});

test("the project's own assetsInlineLimit still applies", async () => {
  const numeric = (
    await viteConfig({ vite: { build: { assetsInlineLimit: 10 } } })
  ).build.assetsInlineLimit;
  assert.equal(numeric("_astro/page.js", js), false);
  assert.equal(numeric("_astro/a.png", Buffer.alloc(9)), true);
  assert.equal(numeric("_astro/a.png", Buffer.alloc(10)), false);

  /** @type {unknown[][]} */
  const seen = [];
  const custom = (/** @type {unknown[]} */ ...args) => {
    seen.push(args);
    return true;
  };
  const wrapped = (
    await viteConfig({ vite: { build: { assetsInlineLimit: custom } } })
  ).build.assetsInlineLimit;
  assert.equal(wrapped("_astro/page.js", js), false);
  assert.equal(wrapped("_astro/a.png", plainJs), true);
  assert.deepEqual(seen, [["_astro/a.png", plainJs]]);
});

test("stands aside when the project controls built URLs itself", async () => {
  for (const options of [
    { build: { assetsPrefix: "https://cdn.example.com" } },
    { vite: { experimental: { renderBuiltUrl: () => undefined } } },
    { vite: { build: { chunkImportMap: true } } },
  ]) {
    const vite = await viteConfig(options);
    assert.equal(vite.experimental, undefined, JSON.stringify(options));
    assert.equal(vite.build, undefined, JSON.stringify(options));
    assert.equal(await imagePlugin(options), undefined);
  }
});

test("the dev server and the Electron main and preload builds are untouched", async () => {
  const dev = await viteConfig({ command: "dev" });
  assert.equal(dev.experimental, undefined);
  assert.equal(dev.build, undefined);
  assert.equal(await imagePlugin({ command: "dev" }), undefined);

  calls.length = 0;
  const vite = { define: { FROM_PROJECT: "1" } };
  await viteConfig({ vite });
  assert.deepEqual(calls[0].main.vite, { define: { FROM_PROJECT: "1" } });
  assert.deepEqual(calls[0].preload.vite, { define: { FROM_PROJECT: "1" } });
});

/**
 * The plugin that makes Astro's image URLs in client chunks relative.
 * @param {Parameters<typeof runSetup>[1]} [options]
 */
async function imagePlugin(options) {
  const { plugins } = await runSetup(electron(), options);
  const plugin = plugins.find(
    (candidate) => candidate.name === "astro-electron:client-image-urls",
  );
  if (!plugin) return undefined;
  assert.ok(typeof plugin.transform === "function");
  assert.ok(typeof plugin.applyToEnvironment === "function");
  return {
    transform: plugin.transform,
    applyToEnvironment: plugin.applyToEnvironment,
  };
}

test("Astro image URLs in client code go through Vite's file URLs", async () => {
  const plugin = await imagePlugin();
  assert.ok(plugin);
  // The module Astro generates for `import picture from "./a.png"`.
  const code = `export default {"src":"__ASTRO_ASSET_IMAGE__Ab12$x__","width":2,"height":2,"format":"png"}`;
  assert.equal(
    plugin.transform(code, "/project/src/a.png").code,
    `export default {"src":import.meta.ROLLDOWN_FILE_URL_Ab12$x,"width":2,"height":2,"format":"png"}`,
  );
});

const environment = (/** @type {string} */ consumer) => ({
  config: { consumer },
});

test("other code and server environments are untouched", async () => {
  const plugin = await imagePlugin();
  assert.ok(plugin);
  assert.equal(
    plugin.transform(
      `export const a = "/astro-electron/_astro/a.png";`,
      "a.ts",
    ),
    null,
  );
  // Only a whole string literal is an image reference.
  const embedded = `"see __ASTRO_ASSET_IMAGE__Ab12__ here"`;
  assert.equal(plugin.transform(embedded, "a.ts"), null);
  assert.equal(plugin.applyToEnvironment(environment("client")), true);
  assert.equal(plugin.applyToEnvironment(environment("server")), false);
});
