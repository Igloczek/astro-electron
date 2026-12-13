# 2026-12-13: Hotfix fast path when we can verify the fix ourselves

Decision (maintainer, 2026-12-13), amending [the alpha rule](2026-12-13-alpha-releases-and-verified-claims.md): hotfixes keep the fast path, but no release (stable or beta) ships a fix for a user-reported issue until we are sure it fixes the reported problem. The path depends only on whether we can reproduce the failure, never on how urgent the issue is.

- **Verified:** a red-first test (unit test or fixture case) reproduces the reported failure and passes with the fix, or we verified it on a setup we actually have. The pull request merges once reviewed and green and ships at once as a stable patch, with no alpha. The issue gets "Fixed in X.Y.Z, verified by `<test>`; please confirm it works on your setup" and the `awaiting-confirmation` label.
- **Unverified:** the fix depends on an OS, Electron version, environment or setup we can't reproduce. Only an alpha (`X.Y.Z-alpha.<issue>.<build>`, npm `alpha`) is published from the unmerged branch, with "should fix it, please test" wording. No merge, no stable and no beta until the reporter confirms.

Issue lifecycle: after a verified stable release, the issue stays open until the reporter confirms (then it closes and the star request applies). Without a reply, one reminder after about 7 days, then about 7 days later the issue closes with a comment saying the test still covers it and that replying reopens it. No escalation, because the test is the proof. A report that the verified release still fails means the test missed something about their setup: the follow-up takes the alpha path unless a new red-first test captures the difference.

Why: the alpha rule stopped premature "fixed" claims, but made every hotfix wait on a reporter even when our own test already proves the fix. Releasing only what is proven, by our test or by the reporter, keeps both speed and trust.

Superseded the same day by [no prerelease builds](2026-12-13-no-prerelease-builds-repro-first.md); the rules now live in the shared playbook ([npm channel](../oss/channels/npm.md), [reported-fixes](../oss/topics/reported-fixes.md)).

Superseded in part the same day: the unverified (alpha) path was replaced by a request for a minimal reproduction, and a follow-up after a release that still fails takes a new red-first test or that request ([no prerelease builds, reproduce first](2026-12-13-no-prerelease-builds-repro-first.md)). The verified fast path and its no-reply handling stand.

Amended the same day: issues no longer close after a reminder with no reply; they stay open with `awaiting-confirmation` ([close only junk, npm cleanup is manual](2026-12-13-close-only-junk-npm-cleanup-is-manual.md)).

Superseded in part the same day: for a bug fix the star request is no longer a reply at confirmation time but part of the release comment ("the release with your fix is live", release page link, install command), and the confirmation closes the issue with no further comment, and every merged change users get ships right after merge instead of in a Wednesday weekly release ([release at once, star ask last](2026-12-13-release-at-once-star-ask-last.md)).
