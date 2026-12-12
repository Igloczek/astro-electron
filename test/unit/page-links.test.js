// Links to pages written as files (build.format "file" or "preserve"):
// `file://` does not add `.html`, so a built page must link to the file.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";
import { loadIntegration, runBuildDone } from "./helpers.js";

const { electron } = await loadIntegration();
const root = await mkdtemp(path.join(tmpdir(), "astro-electron-pages-"));
after(() => rm(root, { recursive: true, force: true }));

let counter = 0;

/**
 * Writes the pages (route outputs) and extra files, runs `astro:build:done`
 * `passes` times and returns a reader for the result.
 * @param {Record<string, string>} pages
 * @param {Record<string, string>} [files]
 * @param {number} [passes]
 */
async function build(pages, files = {}, passes = 1) {
  const dir = path.join(root, String(counter++));
  for (const [name, content] of Object.entries({ ...files, ...pages })) {
    const file = path.join(dir, name);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
  }
  for (let pass = 0; pass < passes; pass++) {
    await runBuildDone(electron(), {
      dir: pathToFileURL(dir + "/"),
      assets: new Map(
        Object.keys(pages).map((name) => [
          name,
          [pathToFileURL(path.join(dir, name))],
        ]),
      ),
    });
  }
  return (/** @type {string} */ name) => readFile(path.join(dir, name), "utf8");
}

test('build.format "file": extensionless links open the page file', async () => {
  const read = await build({
    "index.html": [
      `<a href="./about">a</a>`,
      `<a href="about?tab=2#team">b</a>`,
      `<a href="/astro-electron/about">c</a>`,
      `<a href="./blog/post">d</a>`,
      `<a href="./404">e</a>`,
      `<a href="./caf%C3%A9">f</a>`,
    ].join(""),
    "about.html": "",
    "blog/post.html": `<a href="../about">up</a><a href="./post">self</a>`,
    "404.html": "",
    "café.html": "",
  });
  assert.equal(
    await read("index.html"),
    [
      `<a href="./about.html">a</a>`,
      `<a href="about.html?tab=2#team">b</a>`,
      `<a href="./about.html">c</a>`,
      `<a href="./blog/post.html">d</a>`,
      `<a href="./404.html">e</a>`,
      `<a href="./caf%C3%A9.html">f</a>`,
    ].join(""),
  );
  assert.equal(
    await read("blog/post.html"),
    `<a href="../about.html">up</a><a href="./post.html">self</a>`,
  );
});

test("a link with a trailing slash falls back to the page file", async () => {
  // trailingSlash "always" with build.format "file": blog/index.astro is
  // written as blog.html, and links end in a slash.
  const read = await build({
    "index.html": `<a href="./blog/">a</a><a href="/astro-electron/blog/?p=2">b</a><a href="./both/">c</a>`,
    "blog.html": "",
    "both.html": "",
    "both/index.html": "",
  });
  assert.equal(
    await read("index.html"),
    `<a href="./blog.html">a</a><a href="./blog.html?p=2">b</a><a href="./both/index.html">c</a>`,
  );
});

test("a page file wins over a folder with the same name, an exact file over both", async () => {
  const read = await build(
    {
      "index.html": `<a href="./about">page</a><a href="./about/">folder</a><a href="./LICENSE">file</a>`,
      "about.html": "",
      "about/index.html": "",
    },
    { LICENSE: "", "LICENSE.html": "" },
  );
  assert.equal(
    await read("index.html"),
    `<a href="./about.html">page</a><a href="./about/index.html">folder</a><a href="./LICENSE">file</a>`,
  );
});

test("links that resolve to nothing, and dot segments, keep the folder rule only", async () => {
  const html = `<a href="./missing">a</a><a href="./missing/">b</a><a href="..">c</a><a href="./about.html">d</a><a href="../about">e</a>`;
  const read = await build({ "index.html": html, "about.html": "" });
  assert.equal(await read("index.html"), html);
  const nested = await build({
    "blog.html": "",
    "blog/post.html": `<a href=".">a</a><a href="./">b</a><a href="..">c</a>`,
  });
  // No blog/index.html, and "." does not map to blog.html.
  assert.equal(
    await nested("blog/post.html"),
    `<a href=".">a</a><a href="./">b</a><a href="..">c</a>`,
  );
});

test("rewritten links are stable when the hook runs again", async () => {
  const read = await build(
    {
      "index.html": `<a href="./about">a</a><a href="./nested/">b</a><a href="./blog/">c</a>`,
      "about.html": "",
      "nested/index.html": "",
      "blog.html": "",
    },
    {},
    2,
  );
  assert.equal(
    await read("index.html"),
    `<a href="./about.html">a</a><a href="./nested/index.html">b</a><a href="./blog.html">c</a>`,
  );
});
