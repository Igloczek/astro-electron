#!/usr/bin/env node
// Maps a release tag to its npm dist-tag, or fails with the reason.
// `.github/workflows/publish.yml` runs it before publishing:
//
//   node scripts/release-channel.mjs <tag> <package.json version>
//
// prints `latest`, `beta` or `alpha`. Accepted tags (no `v` prefix):
//   X.Y.Z                     stable, from master          -> latest
//   X.Y.Z-beta.N              already on master            -> beta
//   X.Y.Z-alpha.<issue>.<n>   unmerged fix for one issue   -> alpha
// Every number is a non-negative integer without leading zeros; the issue or
// pull request number and the build/beta counters start at 1.
import { fileURLToPath } from "node:url";

const number = "(?:0|[1-9][0-9]*)";
const counter = "[1-9][0-9]*";
const core = `${number}\\.${number}\\.${number}`;

/** @type {[RegExp, "latest" | "beta" | "alpha"][]} */
const channels = [
  [new RegExp(`^${core}$`), "latest"],
  [new RegExp(`^${core}-beta\\.${counter}$`), "beta"],
  [new RegExp(`^${core}-alpha\\.${counter}\\.${counter}$`), "alpha"],
];

/**
 * @param {string} tag the pushed git tag
 * @param {string} version package.json's version at that tag
 * @returns {"latest" | "beta" | "alpha"}
 */
export function releaseChannel(tag, version) {
  const match = channels.find(([pattern]) => pattern.test(tag));
  if (!match) {
    throw new Error(
      `Tag ${tag} must be X.Y.Z, X.Y.Z-beta.N or X.Y.Z-alpha.<issue>.<build> with no prefix.`,
    );
  }
  if (tag !== version) {
    throw new Error(
      `Tag ${tag} does not match package.json version ${version}.`,
    );
  }
  return match[1];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [tag = "", version = ""] = process.argv.slice(2);
  try {
    console.log(releaseChannel(tag, version));
  } catch (error) {
    console.error(`::error::${/** @type {Error} */ (error).message}`);
    process.exit(1);
  }
}
