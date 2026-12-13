# 2026-12-13: Alpha releases for reported fixes, and claims only what is verified

Decision (maintainer, 2026-12-13): a fix for a specific user-reported issue or pull request is published as an alpha from the unmerged fix branch, and its pull request merges only after the reporter (or another affected user) confirms the alpha fixes it.

- Alpha versions are `X.Y.Z-alpha.<issue or PR number>.<build>`, such as `1.2.0-alpha.60.1`, then `.2`, `.3`. Dots, so `.10` sorts after `.2`. `X.Y.Z` is the version the fix would ship in. Published with npm `--tag alpha`, never `latest`; the GitHub release is a pre-release.
- Beta (`X.Y.Z-beta.N`, npm `beta`) is only for what is already on `master` and known to work. Stable `X.Y.Z` releases are unchanged.
- Once confirmed: merge, ship through the normal path (stable, or beta first when useful), and then the star request applies, after the reporter confirms the stable release.
- Without a reproducing test or the reporter's confirmation, we never claim it is fixed: "This should fix it, but we couldn't verify it on your setup. Please install … and let us know if it works." A hard claim names the concrete test that backs it.
- No reply: one polite reminder after about 7 days, then the item stays open, the daily sweep lists it and it is escalated to the maintainer. Never merge on the assumption that it works.
- Dependabot, internal refactors and work not tied to a user report keep the normal flow.

Why: issues kept being called fixed, and then the reporter came back again and again saying it still did not work.

`publish.yml` picks the npm dist-tag from the tag with `scripts/release-channel.mjs` and refuses stable or beta tags that are not on `master`. The rule lives in `AGENTS.md` ("Fixes for reported issues wait for confirmation", "Releases"); the comment templates and the `awaiting-confirmation` label in `.github/triage.md` ("Verified fixes, alpha releases and confirmation").

Amended the same day: a fix we can verify ourselves with a red-first test (or on a setup we have) skips the alpha and ships stable at once; the alpha path is for fixes we can't reproduce ([hotfix fast path](2026-12-13-hotfix-fast-path-when-verified.md)).

Superseded in part the same day: alpha and beta builds were dropped; a bug we can't reproduce now gets a request for a minimal reproduction instead of an alpha ([no prerelease builds, reproduce first](2026-12-13-no-prerelease-builds-repro-first.md)). The rule against unverified claims stands.

Superseded in part the same day: for a bug fix the star request is no longer a reply at confirmation time but part of the release comment ("the release with your fix is live", release page link, install command), and the confirmation closes the issue with no further comment, and every merged change users get ships right after merge instead of in a Wednesday weekly release ([release at once, star ask last](2026-12-13-release-at-once-star-ask-last.md)).
