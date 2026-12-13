import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import { releaseChannel } from "../../scripts/release-channel.mjs";

const script = path.resolve(
  import.meta.dirname,
  "../../scripts/release-channel.mjs",
);

test("stable, beta and alpha tags publish to their npm dist-tag", () => {
  assert.equal(releaseChannel("1.2.0", "1.2.0"), "latest");
  assert.equal(releaseChannel("0.10.0", "0.10.0"), "latest");
  assert.equal(releaseChannel("1.2.0-beta.1", "1.2.0-beta.1"), "beta");
  assert.equal(releaseChannel("1.2.0-beta.12", "1.2.0-beta.12"), "beta");
  assert.equal(releaseChannel("1.2.0-alpha.60.1", "1.2.0-alpha.60.1"), "alpha");
  assert.equal(
    releaseChannel("1.2.0-alpha.60.10", "1.2.0-alpha.60.10"),
    "alpha",
  );
});

test("tags outside the three formats are rejected", () => {
  for (const tag of [
    "v1.2.0",
    "1.2",
    "1.2.0.1",
    "01.2.0",
    "1.2.0-alpha",
    "1.2.0-alpha.60",
    "1.2.0-alpha.60-1",
    "1.2.0-alpha60.1",
    "1.2.0-alpha.060.1",
    "1.2.0-alpha.0.1",
    "1.2.0-alpha.60.0",
    "1.2.0-alpha.60.1.1",
    "1.2.0-beta",
    "1.2.0-beta.0",
    "1.2.0-beta.1.1",
    "1.2.0-rc.1",
    "1.2.0+build.1",
    " 1.2.0",
    "",
  ]) {
    assert.throws(() => releaseChannel(tag, tag), /must be X\.Y\.Z/, tag);
  }
});

test("the tag must match package.json's version", () => {
  assert.throws(
    () => releaseChannel("1.2.0-alpha.60.2", "1.2.0-alpha.60.1"),
    /does not match package.json version 1\.2\.0-alpha\.60\.1/,
  );
  assert.throws(() => releaseChannel("1.2.0", "1.2.0-alpha.60.1"));
});

test("the command prints the dist-tag or fails with a workflow error", () => {
  assert.equal(
    execFileSync(
      process.execPath,
      [script, "1.2.0-alpha.60.1", "1.2.0-alpha.60.1"],
      {
        encoding: "utf8",
      },
    ),
    "alpha\n",
  );
  assert.throws(
    () =>
      execFileSync(process.execPath, [script, "v1.2.0", "1.2.0"], {
        encoding: "utf8",
        stdio: "pipe",
      }),
    (/** @type {{ status: number, stderr: string }} */ error) =>
      error.status === 1 && error.stderr.startsWith("::error::Tag v1.2.0"),
  );
});
