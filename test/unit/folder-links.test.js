// Links to folders: `file://` serves no index.html for a directory, so a
// built page must link to the folder's index.html itself.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";
import { loadIntegration, runBuildDone } from "./helpers.js";

const { electron } = await loadIntegration();
const root = await mkdtemp(path.join(tmpdir(), "astro-electron-links-"));
after(() => rm(root, { recursive: true, force: true }));

let counter = 0;

/**
 * Builds an output directory with the given pages (route outputs) and extra
 * files, runs `astro:build:done` and returns a reader for the result.
 * @param {Record<string, string>} pages
 * @param {Record<string, string>} [files]
 */
async function build(pages, files = {}) {
  const dir = path.join(root, String(counter++));
  for (const [name, content] of Object.entries({ ...files, ...pages })) {
    const file = path.join(dir, name);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
  }
  await runBuildDone(electron(), {
    dir: pathToFileURL(dir + "/"),
    assets: new Map(
      Object.keys(pages).map((name) => [
        name,
        [pathToFileURL(path.join(dir, name))],
      ]),
    ),
  });
  return (/** @type {string} */ name) => readFile(path.join(dir, name), "utf8");
}

const folders = {
  "nested/index.html": "<p>nested</p>",
  "nested/deeper/index.html": "<p>deeper</p>",
};

/**
 * Rewrites one snippet placed in `index.html`, next to the `folders` pages.
 * @param {string} html
 * @param {Record<string, string>} [files]
 */
async function rewrite(html, files = {}) {
  const read = await build({ "index.html": html, ...folders }, files);
  return read("index.html");
}

test("a link to a folder opens the folder's index.html", async () => {
  assert.equal(
    await rewrite(
      `<a href="./nested/">a</a><a href="nested/deeper/">b</a><a href="./nested">c</a>`,
    ),
    `<a href="./nested/index.html">a</a><a href="nested/deeper/index.html">b</a><a href="./nested/index.html">c</a>`,
  );
});

test("links to the build base are rewritten to the folder's index.html", async () => {
  const read = await build({
    "index.html": `<a href="/astro-electron/">home</a><a href="/astro-electron/nested/">n</a><a href="/astro-electron">h</a>`,
    "nested/index.html": `<a href="/astro-electron/">home</a><a href="..">up</a><a href="./">self</a><a href=".">dot</a>`,
  });
  assert.equal(
    await read("index.html"),
    `<a href="./index.html">home</a><a href="./nested/index.html">n</a><a href="./index.html">h</a>`,
  );
  assert.equal(
    await read("nested/index.html"),
    `<a href="../index.html">home</a><a href="../index.html">up</a><a href="./index.html">self</a><a href="./index.html">dot</a>`,
  );
});

test("query strings and hash fragments are kept", async () => {
  assert.equal(
    await rewrite(
      `<a href="./nested/?tab=2#top">a</a><a href="./nested#x">b</a><a href="./#main">c</a>`,
    ),
    `<a href="./nested/index.html?tab=2#top">a</a><a href="./nested/index.html#x">b</a><a href="./index.html#main">c</a>`,
  );
});

test("external links, other schemes, anchors and queries are untouched", async () => {
  const html = [
    "https://example.com/nested/",
    "//example.com/nested/",
    "mailto:someone@example.com",
    "javascript:void(0)",
    "file:///nested/",
    "#nested",
    "?nested",
    "",
    "/nested/",
    "./nested/index.html",
    "./missing/",
    "./nested/?a=1&amp;b=2",
    "./a&amp;b/",
    "nested\\",
  ]
    .map((href) => `<a href="${href}">x</a>`)
    .join("");
  assert.equal(
    await rewrite(html, { "a&b/index.html": "" }),
    html.replace(
      `href="./nested/?a=1&amp;b=2"`,
      `href="./nested/index.html?a=1&amp;b=2"`,
    ),
  );
});

test("links that leave the build output are untouched", async () => {
  assert.equal(
    await rewrite(`<a href="../">up</a><a href="../../x/">x</a>`),
    `<a href="../">up</a><a href="../../x/">x</a>`,
  );
});

test("a page with the folder's name wins over the folder", async () => {
  // build.format "file" or "preserve": about.html and about/index.html.
  // test/unit/page-links.test.js covers links to pages.
  const html = `<a href="./about">page</a><a href="./about/">folder</a>`;
  assert.equal(
    await rewrite(html, { "about.html": "", "about/index.html": "" }),
    `<a href="./about.html">page</a><a href="./about/index.html">folder</a>`,
  );
});

test('build.format "file" output links to the page files', async () => {
  const read = await build({
    "index.html": `<a href="./nested">n</a><a href="./nested/deeper">d</a>`,
    "nested.html": `<a href="./">home</a>`,
    "nested/deeper.html": `<a href="../nested">n</a>`,
  });
  assert.equal(
    await read("index.html"),
    `<a href="./nested.html">n</a><a href="./nested/deeper.html">d</a>`,
  );
  // The root folder has an index.html, so "./" from nested.html is a folder link.
  assert.equal(await read("nested.html"), `<a href="./index.html">home</a>`);
  assert.equal(
    await read("nested/deeper.html"),
    `<a href="../nested.html">n</a>`,
  );
});

test("only the href of <a> and <area> start tags is rewritten", async () => {
  const html = [
    `<A HREF="./nested/">upper</A>`,
    `<area shape="rect" href='./nested/'>`,
    `<a href=./nested/>unquoted</a>`,
    `<a data-href="./nested/" hreflang="en" title="href=./nested/">attrs</a>`,
    `<a title="a > b" href="./nested/">quoted gt</a>`,
    `<a href="./nested/" href="./nested/deeper/">first wins</a>`,
    `<a-custom href="./nested/"></a-custom>`,
    `<abbr href="./nested/"></abbr>`,
    `<link rel="prefetch" href="./nested/">`,
    `<iframe src="./nested/"></iframe>`,
    `<form action="./nested/"></form>`,
    `<p>see href="./nested/"</p>`,
    `<a href=" ./nested/ ">spaces</a>`,
  ].join("\n");
  assert.equal(
    await rewrite(html),
    [
      `<A HREF="./nested/index.html">upper</A>`,
      `<area shape="rect" href='./nested/index.html'>`,
      `<a href=./nested/index.html>unquoted</a>`,
      `<a data-href="./nested/" hreflang="en" title="href=./nested/">attrs</a>`,
      `<a title="a > b" href="./nested/index.html">quoted gt</a>`,
      `<a href="./nested/index.html" href="./nested/deeper/">first wins</a>`,
      `<a-custom href="./nested/"></a-custom>`,
      `<abbr href="./nested/"></abbr>`,
      `<link rel="prefetch" href="./nested/">`,
      `<iframe src="./nested/"></iframe>`,
      `<form action="./nested/"></form>`,
      `<p>see href="./nested/"</p>`,
      `<a href=" ./nested/index.html ">spaces</a>`,
    ].join("\n"),
  );
});

test("percent-encoded folder names keep their encoding", async () => {
  assert.equal(
    await rewrite(`<a href="./caf%C3%A9/">a</a><a href="./x%2Fy/">b</a>`, {
      "café/index.html": "",
      "x/y/index.html": "",
    }),
    `<a href="./caf%C3%A9/index.html">a</a><a href="./x%2Fy/">b</a>`,
  );
});

test("meta refresh redirects to a folder open its index.html", async () => {
  // The redirect pages Astro writes for `redirects` and i18n.
  const read = await build({
    "index.html": `<!doctype html><title>Redirecting to: /astro-electron/nested/</title><meta http-equiv="refresh" content="0;url=/astro-electron/nested/"><a href="/astro-electron/nested/">x</a>`,
    "a/index.html": `<meta content="2; URL='../nested/#top'" http-equiv="Refresh">`,
    "b/index.html": `<meta name="refresh" content="0;url=../nested/"><meta http-equiv="refresh" content="5">`,
    ...folders,
  });
  assert.equal(
    await read("index.html"),
    `<!doctype html><title>Redirecting to: ./nested/</title><meta http-equiv="refresh" content="0;url=./nested/index.html"><a href="./nested/index.html">x</a>`,
  );
  assert.equal(
    await read("a/index.html"),
    `<meta content="2; URL='../nested/index.html#top'" http-equiv="Refresh">`,
  );
  assert.equal(
    await read("b/index.html"),
    `<meta name="refresh" content="0;url=../nested/"><meta http-equiv="refresh" content="5">`,
  );
});

test("pages with a <base> element and non-HTML outputs are untouched", async () => {
  const read = await build({
    "index.html": `<base href="https://example.com/"><a href="./nested/">x</a>`,
    "feed.xml": `<link href="./nested/"/>`,
    ...folders,
  });
  assert.equal(
    await read("index.html"),
    `<base href="https://example.com/"><a href="./nested/">x</a>`,
  );
  assert.equal(await read("feed.xml"), `<link href="./nested/"/>`);
});

test("links in inline script text and templates are rewritten too", async () => {
  // Harmless and wanted: only links to an existing folder change.
  assert.equal(
    await rewrite(
      `<template><a href="./nested/">t</a></template><script>el.innerHTML = '<a href="./nested/">s</a>';</script>`,
    ),
    `<template><a href="./nested/index.html">t</a></template><script>el.innerHTML = '<a href="./nested/index.html">s</a>';</script>`,
  );
});

test("<basefont> or text mentioning <base does not skip a page", async () => {
  assert.equal(
    await rewrite(`<basefont size="3"><a href="./nested/">x</a>`),
    `<basefont size="3"><a href="./nested/index.html">x</a>`,
  );
});

test("a <base> on one page does not affect the next pages", async () => {
  const read = await build({
    "a/index.html": `<base href="/"><a href="../nested/">x</a>`,
    "b/index.html": `<base href="/"><a href="../nested/">x</a>`,
    "c/index.html": `<a href="../nested/">x</a>`,
    "d/index.html": `<a href="../nested/">x</a>`,
    ...folders,
  });
  assert.equal(
    await read("c/index.html"),
    `<a href="../nested/index.html">x</a>`,
  );
  assert.equal(
    await read("d/index.html"),
    `<a href="../nested/index.html">x</a>`,
  );
});
