# 2026-12-13: No prerelease builds; reproduce a reported bug before fixing it

Decision (maintainer, 2026-12-13), replacing the alpha path of [the alpha rule](2026-12-13-alpha-releases-and-verified-claims.md) and [the hotfix fast path](2026-12-13-hotfix-fast-path-when-verified.md): this npm package publishes no alpha, beta or other prerelease builds, and users never get a build of an unmerged branch.

- **Reproduced:** a red-first test reproduces the reported failure. The fix merges and ships at once as a stable patch; the issue gets "Fixed in X.Y.Z, verified by `<test>`; please confirm it works on your setup" and the `awaiting-confirmation` label. No reply: one reminder after about 7 days, then about 7 days later a close saying the test still covers it and that replying reopens it.
- **Not reproduced:** we claim nothing and build no guessed fix. The issue gets a request for a minimal reproduction (a small repository or a StackBlitz project) and the `needs-repro` label, and stays open. Once a test reproduces it, it takes the path above. No reply: one reminder after about 7 days, then about 7 days later a close as not reproducible saying that replying with a reproduction reopens it. Silence is never escalated to the maintainer.
- **One channel:** npm `latest` from an `X.Y.Z` tag on `master`. `publish.yml` checks the tag format, that it matches `package.json` and that it is on `master`; `scripts/release-channel.mjs` and the alpha and beta channels are gone. Beta had never been used (npm never had a beta version).
- **No pre-release clutter:** any GitHub pre-release and its tag, and any npm version with a prerelease suffix, are removed (`npm unpublish` where npm's policy allows it, otherwise `npm deprecate` plus `npm dist-tag rm`). Stable versions are never deleted. When this was decided, npm had only 0.1.0 to 1.1.3 with the `latest` dist-tag, and GitHub had no pre-releases or prerelease tags.

Why: an npm package is easy for us to test, so a bug we can reproduce is proven by our own test, and a bug we can't reproduce should not get a guessed fix shipped to users as a test build. Prerelease builds added versions, tags and labels to clean up without adding proof.

The rule lives in `AGENTS.md` ("Reported bugs: reproduce first, then ship", "Claim only what is verified", "Releases"); the flow, labels and templates in `.github/triage.md` ("Reported bugs: reproduction, fixes and confirmation").

Amended the same day: no timed closes (after the one reminder, issues stay open with `needs-repro` or `awaiting-confirmation`), and npm cleanup is escalated to the maintainer, since agents only have trusted publishing and cannot unpublish, deprecate or remove dist-tags ([close only junk, npm cleanup is manual](2026-12-13-close-only-junk-npm-cleanup-is-manual.md)).
