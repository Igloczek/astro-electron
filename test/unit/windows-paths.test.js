// Output paths on Windows: file URLs are `file:///C:/...` and `path` joins
// with `\`, but the paths written into the output are URLs and must use `/`.
// This file swaps `path` for a variant with Windows separators; CI also runs
// the unit tests and a fixture build on Windows.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, mock, test } from "node:test";
import { pathToFileURL } from "node:url";
import { loadIntegration, runBuildDone } from "./helpers.js";

// Like path.win32, `relative` returns `\`-separated paths. The paths stay
// POSIX paths so the files can still be read and written here.
const windowsLike = {
  ...path.posix,
  sep: "\\",
  relative: (/** @type {string} */ from, /** @type {string} */ to) =>
    path.posix.relative(from, to).replaceAll("/", "\\"),
};
mock.module("path", { defaultExport: windowsLike, namedExports: windowsLike });

const { electron } = await loadIntegration();
const root = await mkdtemp(path.join(tmpdir(), "astro-electron-win-"));
after(() => rm(root, { recursive: true, force: true }));

// On Windows the real `path` runs instead (in every other test file).
const skip = process.platform === "win32";

test(
  "relative paths use / when the platform separator is \\",
  { skip },
  async () => {
    const dir = path.join(root, "app");
    const files = {
      "index.html": `<link href="/astro-electron/_astro/a.css">`,
      "a/b/index.html": `<link href="/astro-electron/_astro/a.css"><script>const u = "/astro-electron/x.png";</script>`,
      "_astro/a.css": `.a { background: url(/public/bg.png) }`,
      "_astro/fonts/b.css": `.a { background: url(/public/bg.png) }`,
    };
    for (const [name, content] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(dir, name)), { recursive: true });
      await writeFile(path.join(dir, name), content);
    }
    await runBuildDone(electron(), {
      dir: pathToFileURL(dir + "/"),
      assets: new Map([
        ["/", [pathToFileURL(path.join(dir, "index.html"))]],
        ["/a/b", [pathToFileURL(path.join(dir, "a/b/index.html"))]],
      ]),
    });
    const read = (/** @type {string} */ name) =>
      readFile(path.join(dir, name), "utf8");
    assert.equal(await read("index.html"), `<link href="./_astro/a.css">`);
    assert.equal(
      await read("a/b/index.html"),
      `<link href="../../_astro/a.css"><script>const u = "../../x.png";</script>`,
    );
    assert.equal(
      await read("_astro/a.css"),
      `.a { background: url(../bg.png) }`,
    );
    assert.equal(
      await read("_astro/fonts/b.css"),
      `.a { background: url(../../bg.png) }`,
    );
  },
);
