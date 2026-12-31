// Symlinks in the build output, which another integration or script can put
// there before `astro:build:done`: nothing outside the output is written.
import assert from "node:assert/strict";
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, mock, test } from "node:test";
import { pathToFileURL } from "node:url";
import { loadIntegration, runBuildDone } from "./helpers.js";

const { electron } = await loadIntegration();
const root = await mkdtemp(path.join(tmpdir(), "astro-electron-links-"));
after(() => rm(root, { recursive: true, force: true }));

const css = `.a { background: url("/public/x.png") }`;
const html = `<img src="/public/x.png">`;

// File symlinks need extra rights on Windows; junctions don't.
const skip = process.platform === "win32";

let counter = 0;

/**
 * A fresh folder with the given files, and helpers for its `out` build output.
 * @param {Record<string, string>} files
 */
async function makeProject(files) {
  const project = path.join(root, String(counter++));
  const at = (/** @type {string} */ name) => path.join(project, name);
  await mkdir(at("out"), { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    await mkdir(path.dirname(at(name)), { recursive: true });
    await writeFile(at(name), content);
  }
  const warn = mock.fn();
  return {
    warn,
    read: (/** @type {string} */ name) => readFile(at(name), "utf8"),
    linkFolder: (/** @type {string} */ name, /** @type {string} */ target) =>
      symlink(at(target), at(name), "junction"),
    linkFile: (/** @type {string} */ name, /** @type {string} */ target) =>
      symlink(at(target), at(name), "file"),
    /** Runs the hook with these files as route outputs. */
    build: (/** @type {string[]} */ pages = [], dir = "out") =>
      runBuildDone(electron(), {
        dir: pathToFileURL(at(dir) + path.sep),
        assets: new Map(
          pages.map((page) => [page, [pathToFileURL(at(`${dir}/${page}`))]]),
        ),
        logger: { warn },
      }),
  };
}

test("a stylesheet in a linked folder outside the output is not written", async () => {
  const project = await makeProject({
    "outside/o.css": css,
    "out/nested/own.css": css,
  });
  await project.linkFolder("out/linkdir", "outside");
  await project.build();
  assert.equal(await project.read("outside/o.css"), css);
  assert.equal(
    await project.read("out/nested/own.css"),
    `.a { background: url("../x.png") }`,
  );
});

test(
  "a linked stylesheet outside the output is not written",
  { skip },
  async () => {
    const project = await makeProject({ "outside/o.css": css });
    await project.linkFile("out/o.css", "outside/o.css");
    await project.build();
    assert.equal(await project.read("outside/o.css"), css);
  },
);

test("a route output in a linked folder outside the output is not written", async () => {
  // A sibling whose name starts like the output folder's is outside too.
  const project = await makeProject({
    "out-side/index.html": html,
    "out/index.html": html,
  });
  await project.linkFolder("out/linked", "out-side");
  await project.build(["linked/index.html", "index.html"]);
  assert.equal(await project.read("out-side/index.html"), html);
  assert.equal(await project.read("out/index.html"), `<img src="./x.png">`);
  assert.equal(project.warn.mock.callCount(), 1);
  assert.match(
    project.warn.mock.calls[0].arguments[0],
    /linked.index\.html.*outside the build output/,
  );
});

test(
  "a linked route output outside the output is not written",
  { skip },
  async () => {
    const project = await makeProject({ "outside/index.html": html });
    await project.linkFile("out/index.html", "outside/index.html");
    await project.build(["index.html"]);
    assert.equal(await project.read("outside/index.html"), html);
  },
);

test("files reached through links inside the output are rewritten once, for their own location", async () => {
  const project = await makeProject({
    "out/a/b/index.html": html,
    "out/a/b/own.css": css,
    "out/..dots/own.css": css,
  });
  await project.linkFolder("out/link", "out/a/b");
  await project.build(["link/index.html", "a/b/index.html", "link/own.css"]);
  assert.equal(
    await project.read("out/a/b/index.html"),
    `<img src="../../x.png">`,
  );
  assert.equal(
    await project.read("out/a/b/own.css"),
    `.a { background: url("../../x.png") }`,
  );
  assert.equal(
    await project.read("out/..dots/own.css"),
    `.a { background: url("../x.png") }`,
  );
  assert.equal(project.warn.mock.callCount(), 0);
});

test("a page only listed through a link inside the output is rewritten for the link", async () => {
  const project = await makeProject({ "out/a/b/index.html": html });
  await project.linkFolder("out/link", "out/a/b");
  await project.build(["link/index.html"]);
  assert.equal(
    await project.read("out/link/index.html"),
    `<img src="../x.png">`,
  );
});

test("link cycles end", { timeout: 20_000 }, async () => {
  const project = await makeProject({
    "out/a/own.css": css,
    "out/b/own.css": css,
  });
  await project.linkFolder("out/a/loop", "out");
  await project.linkFolder("out/b/loop", "out");
  await project.build();
  for (const name of ["out/a/own.css", "out/b/own.css"]) {
    assert.equal(
      await project.read(name),
      `.a { background: url("../x.png") }`,
    );
  }
});

test("an output folder that is a link itself is rewritten", async () => {
  const project = await makeProject({
    "real/nested/index.html": html,
    "real/nested/own.css": css,
  });
  await project.linkFolder("dist", "real");
  await project.build(["nested/index.html"], "dist");
  assert.equal(
    await project.read("real/nested/index.html"),
    `<img src="../x.png">`,
  );
  assert.equal(
    await project.read("real/nested/own.css"),
    `.a { background: url("../x.png") }`,
  );
});
