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
 * @param {Record<string, string | Buffer>} files
 * @param {string} [directoryName] the build directory's name
 */
async function makeBuild(files, directoryName = String(counter++)) {
  const dir = path.join(root, directoryName);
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
  const readBytes = (/** @type {string} */ name) =>
    readFile(path.join(dir, name));
  return { dir: pathToFileURL(dir + "/"), urls, read, readBytes };
}

const page = `<link rel="stylesheet" href="/astro-electron/_astro/index.css">
<script type="module" src="/astro-electron/_astro/page.js"></script>
<a href="/astro-electron/nested/">Nested</a>
<img src="/public/logo.png">`;

test("rewrites base and /public paths to paths relative to each page", async () => {
  const build = await makeBuild({
    "index.html": page,
    "nested/index.html": page,
    "a/b/index.html": page,
  });
  await runBuildDone(electron(), {
    dir: build.dir,
    assets: new Map([
      ["/", [build.urls["index.html"]]],
      ["/nested", [build.urls["nested/index.html"]]],
      ["/a/b", [build.urls["a/b/index.html"]]],
    ]),
  });
  assert.equal(
    await build.read("index.html"),
    `<link rel="stylesheet" href="./_astro/index.css">
<script type="module" src="./_astro/page.js"></script>
<a href="./nested/index.html">Nested</a>
<img src="./logo.png">`,
  );
  assert.equal(
    await build.read("nested/index.html"),
    `<link rel="stylesheet" href="../_astro/index.css">
<script type="module" src="../_astro/page.js"></script>
<a href="../nested/index.html">Nested</a>
<img src="../logo.png">`,
  );
  assert.match(
    await build.read("a/b/index.html"),
    /href="\.\.\/\.\.\/_astro\/index\.css"/,
  );
});

test("accepts several output files per route", async () => {
  const build = await makeBuild({
    "index.html": page,
    "nested/index.html": page,
  });
  await runBuildDone(electron(), {
    dir: build.dir,
    assets: new Map([
      [
        "/[...slug]",
        [build.urls["index.html"], build.urls["nested/index.html"]],
      ],
    ]),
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
    assets: new Map([["/", [build.urls["index.html"]]]]),
  });
  assert.equal(await build.read("other.html"), page);
});

test("skips routes without output files (server-rendered routes)", async () => {
  const build = await makeBuild({ "index.html": page });
  await runBuildDone(electron(), {
    dir: build.dir,
    assets: new Map([
      ["/api", []],
      ["/", [build.urls["index.html"]]],
    ]),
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
    assets: new Map([["/", [build.urls["index.html"]]]]),
  });
  assert.equal(
    await build.read("index.html"),
    `<p>Read https://example.com/publications and https://github.com/Igloczek/astro-electron.</p>
<p>/public-ish or /astro-electronic words, ./public/x, a/public/b</p>
<style>.a { background: url(./bg.png) }</style>
<img srcset="./a.png 1x, ./b.png 2x">
<a href="./index.html">Home</a><a href="./index.html?q=1">Q</a><a href="./index.html#top">Top</a>
<astro-island props="{&quot;src&quot;:[0,&quot;./a.png&quot;]}"></astro-island>`,
  );
});

test("rewrites url() in emitted stylesheets relative to each stylesheet", async () => {
  const css = `.a { background: url(/astro-electron/_astro/bg.png) }
@font-face { src: url("/public/font.woff2") format("woff2") }
.b { background: url(https://example.com/public/x.png) }`;
  const build = await makeBuild({
    "index.html": page,
    "_astro/index.css": css,
    "_astro/fonts/nested.css": css,
    "theme.css": css,
  });
  await runBuildDone(electron(), {
    dir: build.dir,
    assets: new Map([["/", [build.urls["index.html"]]]]),
  });
  assert.equal(
    await build.read("_astro/index.css"),
    `.a { background: url(../_astro/bg.png) }
@font-face { src: url("../font.woff2") format("woff2") }
.b { background: url(https://example.com/public/x.png) }`,
  );
  assert.match(
    await build.read("_astro/fonts/nested.css"),
    /url\(\.\.\/\.\.\/_astro\/bg\.png\)/,
  );
  assert.match(await build.read("theme.css"), /url\(\.\/_astro\/bg\.png\)/);
});

test("leaves other emitted files untouched", async () => {
  const script = `const base = "/astro-electron/";`;
  const build = await makeBuild({
    "index.html": page,
    "_astro/page.js": script,
  });
  await runBuildDone(electron(), {
    dir: build.dir,
    assets: new Map([["/", [build.urls["index.html"]]]]),
  });
  assert.equal(await build.read("_astro/page.js"), script);
});

test("a stylesheet that is also route output is rewritten once", async () => {
  const build = await makeBuild({
    "theme.css": `.a { background: url(/public/bg.png) }`,
  });
  await runBuildDone(electron(), {
    dir: build.dir,
    assets: new Map([["/theme.css", [build.urls["theme.css"]]]]),
  });
  assert.equal(
    await build.read("theme.css"),
    `.a { background: url(./bg.png) }`,
  );
});

test("works in a project path with spaces, non-ASCII and URL characters", async () => {
  const build = await makeBuild(
    {
      "index.html": page,
      "nested/index.html": page,
      "a/b/index.html": page,
      "_astro/index.css": `.a { background: url(/public/bg.png) }`,
    },
    "My App #1 [ząż] 100%",
  );
  await runBuildDone(electron(), {
    dir: build.dir,
    assets: new Map([
      ["/", [build.urls["index.html"]]],
      ["/nested", [build.urls["nested/index.html"]]],
      ["/a/b", [build.urls["a/b/index.html"]]],
    ]),
  });
  assert.equal(
    await build.read("nested/index.html"),
    `<link rel="stylesheet" href="../_astro/index.css">
<script type="module" src="../_astro/page.js"></script>
<a href="../nested/index.html">Nested</a>
<img src="../logo.png">`,
  );
  assert.match(
    await build.read("a/b/index.html"),
    /href="\.\.\/\.\.\/_astro\/index\.css"/,
  );
  assert.equal(
    await build.read("_astro/index.css"),
    `.a { background: url(../bg.png) }`,
  );
});

/**
 * Builds the given endpoint outputs, one route per file.
 * @param {Record<string, string | Buffer>} files
 */
async function buildEndpoints(files) {
  const build = await makeBuild(files);
  await runBuildDone(electron(), {
    dir: build.dir,
    assets: new Map(
      Object.entries(build.urls).map(([name, url]) => [`/${name}`, [url]]),
    ),
  });
  return build;
}

const latin1 = (/** @type {string} */ text) => Buffer.from(text, "latin1");

test("leaves binary endpoint output byte-identical", async () => {
  const paths = Buffer.from(' "/public/a.png" "/astro-electron/b.png" ');
  const everyByte = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
  const files = {
    "og.png": Buffer.concat([everyByte, paths]),
    // Invalid UTF-8 without a NUL byte.
    "report.pdf": Buffer.concat([
      Buffer.from("%PDF-1.7\n%"),
      Buffer.from([0xe2, 0xe3, 0xcf, 0xd3]),
      paths,
    ]),
    // Valid UTF-8 with NUL bytes.
    "data.bin": Buffer.concat([Buffer.from([1, 0, 2, 0]), paths]),
    "nested/download": Buffer.concat([everyByte, paths]),
  };
  const build = await buildEndpoints(files);
  for (const [name, bytes] of Object.entries(files)) {
    assert.deepEqual(await build.readBytes(name), bytes, name);
  }
});

test("rewrites paths in text endpoint output of any type", async () => {
  const text = '\uFEFF{"zażółć 🚀": "/public/a.png", "b": "/astro-electron/b"}';
  const names = [
    "a.json",
    "a.xml",
    "a.js",
    "a.txt",
    "a.custom",
    "extensionless",
  ];
  const build = await buildEndpoints(
    Object.fromEntries(names.map((name) => [name, text])),
  );
  for (const name of names) {
    assert.equal(
      await build.read(name),
      '\uFEFF{"zażółć 🚀": "./a.png", "b": "./b"}',
      name,
    );
  }
});

test("rewrites text files in a legacy encoding and keeps their other bytes", async () => {
  const names = [
    "a.css",
    "a.html",
    "a.xml",
    "a.js",
    "a.json",
    "a.txt",
    "a.SVG",
  ];
  const build = await buildEndpoints(
    Object.fromEntries(
      names.map((name) => [name, latin1('/* © é */ "/public/a.png"')]),
    ),
  );
  for (const name of names) {
    assert.deepEqual(
      await build.readBytes(name),
      latin1('/* © é */ "./a.png"'),
      name,
    );
  }
});
