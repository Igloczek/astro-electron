import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";
import { loadIntegration, runBuildDone } from "./helpers.js";

const { electron } = await loadIntegration();
const root = await mkdtemp(path.join(tmpdir(), "astro-electron-unit-"));
after(() => rm(root, { recursive: true, force: true }));

let counter = 0;

/**
 * Writes the given files into a fresh build directory.
 * @param {Record<string, string>} files
 */
async function makeBuild(files) {
  const dir = path.join(root, String(counter++));
  /** @type {Record<string, URL>} */
  const urls = {};
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(dir, name);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
    urls[name] = pathToFileURL(file);
  }
  const read = (/** @type {string} */ name) =>
    readFile(path.join(dir, name), "utf8");
  return { dir: pathToFileURL(dir + "/"), urls, read };
}

const page = `<link rel="stylesheet" href="/astro-electron/_astro/index.css">
<script type="module" src="/astro-electron/_astro/page.js"></script>
<a href="/astro-electron/nested/">Nested</a>
<img src="/public/logo.png">`;

test("rewrites base and /public paths to paths relative to each page (Astro 4 routes)", async () => {
  const build = await makeBuild({
    "index.html": page,
    "nested/index.html": page,
    "a/b/index.html": page,
  });
  await runBuildDone(electron(), {
    dir: build.dir,
    routes: [
      { distURL: build.urls["index.html"] },
      { distURL: build.urls["nested/index.html"] },
      { distURL: build.urls["a/b/index.html"] },
    ],
  });
  assert.equal(
    await build.read("index.html"),
    `<link rel="stylesheet" href="./_astro/index.css">
<script type="module" src="./_astro/page.js"></script>
<a href="./nested/">Nested</a>
<img src="./logo.png">`,
  );
  assert.equal(
    await build.read("nested/index.html"),
    `<link rel="stylesheet" href="../_astro/index.css">
<script type="module" src="../_astro/page.js"></script>
<a href="../nested/">Nested</a>
<img src="../logo.png">`,
  );
  assert.match(
    await build.read("a/b/index.html"),
    /href="\.\.\/\.\.\/_astro\/index\.css"/,
  );
});

test("accepts several output files per route (Astro 5 routes)", async () => {
  const build = await makeBuild({
    "index.html": page,
    "nested/index.html": page,
  });
  await runBuildDone(electron(), {
    dir: build.dir,
    routes: [
      { distURL: [build.urls["index.html"], build.urls["nested/index.html"]] },
    ],
  });
  assert.match(await build.read("index.html"), /href="\.\/_astro\/index\.css"/);
  assert.match(
    await build.read("nested/index.html"),
    /href="\.\.\/_astro\/index\.css"/,
  );
});

test("leaves files that are not route output untouched", async () => {
  const build = await makeBuild({ "index.html": page, "other.html": page });
  await runBuildDone(electron(), {
    dir: build.dir,
    routes: [{ distURL: build.urls["index.html"] }],
  });
  assert.equal(await build.read("other.html"), page);
});

test("rewrites the output Astro 6+ reports in assets", async () => {
  const build = await makeBuild({
    "index.html": page,
    "nested/index.html": page,
  });
  await runBuildDone(electron(), {
    dir: build.dir,
    assets: new Map([
      ["/", [build.urls["index.html"]]],
      ["/nested", [build.urls["nested/index.html"]]],
    ]),
  });
  assert.match(await build.read("index.html"), /href="\.\/_astro\/index\.css"/);
  assert.match(
    await build.read("nested/index.html"),
    /href="\.\.\/_astro\/index\.css"/,
  );
});

test("skips routes without output files (server-rendered routes)", async () => {
  const build = await makeBuild({ "index.html": page });
  await runBuildDone(electron(), {
    dir: build.dir,
    routes: [{ distURL: undefined }, { distURL: build.urls["index.html"] }],
  });
  assert.match(await build.read("index.html"), /href="\.\/_astro\/index\.css"/);
});

test("only rewrites paths that start with /astro-electron or /public", async () => {
  const text = `<p>Read https://example.com/publications and https://github.com/Igloczek/astro-electron.</p>
<p>/public-ish or /astro-electronic words, ./public/x, a/public/b</p>
<style>.a { background: url(/public/bg.png) }</style>
<img srcset="/public/a.png 1x, /public/b.png 2x">
<a href="/astro-electron">Home</a><a href="/astro-electron/?q=1">Q</a><a href="/astro-electron#top">Top</a>
<astro-island props="{&quot;src&quot;:[0,&quot;/public/a.png&quot;]}"></astro-island>`;
  const build = await makeBuild({ "index.html": text });
  await runBuildDone(electron(), {
    dir: build.dir,
    routes: [{ distURL: build.urls["index.html"] }],
  });
  assert.equal(
    await build.read("index.html"),
    `<p>Read https://example.com/publications and https://github.com/Igloczek/astro-electron.</p>
<p>/public-ish or /astro-electronic words, ./public/x, a/public/b</p>
<style>.a { background: url(./bg.png) }</style>
<img srcset="./a.png 1x, ./b.png 2x">
<a href=".">Home</a><a href="./?q=1">Q</a><a href=".#top">Top</a>
<astro-island props="{&quot;src&quot;:[0,&quot;./a.png&quot;]}"></astro-island>`,
  );
});
