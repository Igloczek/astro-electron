# 2026-12-13: Release right after merge, no weekly release

Decision (maintainer, 2026-12-13), replacing the Wednesday weekly release:

- **No weekly releases.** Every merged change users get from the published package (`src/`, runtime dependencies, peer ranges, `engines`, packaged files) ships in a stable release right after it merges, and for a reported bug once our red-first test reproducing it passes. Changes users don't get (CI, devDependencies, tests, repository-only docs) need no release of their own and ride along with the next one.
- **Hold exception.** A merged change may wait only for work on another issue or pull request that is already in progress and can ship in the same release, never for work that hasn't started.
- **Scheduled task.** `Weekly maintenance + release (Wednesday)` became a weekly maintenance task with no release step; what it merges that users get ships at once like any other change.

Why: a merged change sitting until Wednesday helps nobody when updating costs users only an install.

The same decision also moved the star ask into the release comment posted right after a bug-fix release. That part no longer applies: since the [playbook adoption](2026-12-13-adopt-oss-autopilot-playbook.md) the star ask goes only in the final comment after the reporter confirms the released fix ([final-comment](../oss/topics/final-comment.md)), and releases follow [releases](../oss/topics/releases.md) and the [npm channel](../oss/channels/npm.md).
