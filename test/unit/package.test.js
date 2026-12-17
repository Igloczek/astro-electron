import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

const root = path.resolve(import.meta.dirname, "../..");
const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));

test("the published package contains only the integration and its docs", () => {
  const [packed] = JSON.parse(
    execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], {
      cwd: root,
      encoding: "utf8",
      // npm is a .cmd script on Windows.
      shell: process.platform === "win32",
    }),
  );
  assert.deepEqual(
    packed.files
      .map((/** @type {{ path: string }} */ file) => file.path)
      .toSorted(),
    ["README.md", "package.json", "src/integration.js"],
  );
});

test("the entry point and peer ranges stay what users install against", () => {
  assert.equal(pkg.type, "module");
  assert.equal(pkg.main, "src/integration.js");
  assert.deepEqual(pkg.peerDependencies, {
    astro: ">=7.4.14",
    electron: ">=43.8.4",
  });
  assert.ok(pkg.keywords.includes("astro-integration"));
  assert.ok(pkg.keywords.includes("withastro"));
});

test("the oldest tested versions are the floors of the peer ranges", async () => {
  const oldest = JSON.parse(
    await readFile(path.join(root, "test/oldest-supported.json"), "utf8"),
  );
  assert.equal(`>=${oldest.astro}`, pkg.peerDependencies.astro);
  assert.equal(`>=${oldest.electron}`, pkg.peerDependencies.electron);
});
