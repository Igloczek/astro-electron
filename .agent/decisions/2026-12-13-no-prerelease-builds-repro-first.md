# 2026-12-13: No prerelease builds; reproduce a reported bug before fixing it

Decision (maintainer, 2026-12-13): this npm package publishes no alpha, beta or other prerelease builds, and users never get a build of an unmerged branch. A reported bug is fixed once a red-first test reproduces it; it then merges and ships at once as a stable release. A bug we can't reproduce gets a request for a minimal reproduction (`needs-repro`) and no guessed fix.

This replaced two rules made earlier the same day and since removed from memory: alpha builds (`X.Y.Z-alpha.<issue>.<build>`, npm `alpha`) of unmerged fix branches for user-reported issues, and a hotfix fast path that still used those alphas for fixes we couldn't verify. What survived from them, never claiming a fix that no test or reporter confirmed, is in the shared playbook ([comms](../oss/topics/comms.md), "Say only what you checked").

Project facts from the change:

- One channel: npm `latest` from an `X.Y.Z` tag on `master`. `publish.yml` checks the tag format, that it matches `package.json` and that it is on `master`. `scripts/release-channel.mjs` and the alpha and beta channels were removed. Beta had never been used.
- When this was decided, npm had only 0.1.0 to 1.1.3 with the `latest` dist-tag, and GitHub had no pre-releases or prerelease tags.

Why: an npm package is easy for us to test, so a bug we can reproduce is proven by our own test, and a bug we can't reproduce should not get a guessed fix shipped to users as a test build. Prerelease builds added versions, tags and labels to clean up without adding proof.

The procedure (reminders, labels, what is never closed on a timer, npm cleanup) lives in the shared playbook since its [adoption](2026-12-13-adopt-oss-autopilot-playbook.md): [npm channel](../oss/channels/npm.md), [reported-fixes](../oss/topics/reported-fixes.md), [closing](../oss/topics/closing.md). Agents cannot remove npm versions or dist-tags: see [close only junk, npm cleanup is manual](2026-12-13-close-only-junk-npm-cleanup-is-manual.md).
